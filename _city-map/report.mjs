import { land } from "./land.mjs";

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const periods = new Map([[1, "Today"], [7, "7 days"], [30, "30 days"]]);

export function renderMap(rows, days) {
  const dots = [];
  const table = [];
  let total = 0;
  let mapped = 0;
  rows.forEach(({ city, region, country, lat, lon, views }, index) => {
    const place = escapeHtml([city || "Unknown city", region, country].filter(Boolean).join(", "));
    const label = place + " · " + views + (views === 1 ? " view" : " views");
    total += views;
    if (city && Number.isFinite(lat) && Number.isFinite(lon)) {
      mapped += views;
      const radius = Math.min(10, 3 + Math.log2(views));
      dots.push(`<a href="#city-${index}" aria-label="${label}"><title>${label}</title><circle cx="${(lon + 180) * 2}" cy="${(90 - lat) * 2}" r="${radius}"/></a>`);
    }
    table.push(`<tr id="city-${index}"><td>${place}</td><td>${views}</td></tr>`);
  });
  const links = Array.from(periods, ([value, name]) =>
    `<a href="?days=${value}" ${value === days ? 'aria-current="page"' : ""}>${name}</a>`).join(" ");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visitor cities · Yuan Li</title><style>
*{box-sizing:border-box}body{font:1rem/1.55 system-ui,sans-serif;color:#243644;background:#f6f8fa;max-width:62rem;margin:auto;padding:clamp(1rem,4vw,3rem)}
header{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}h1{margin:0;font-weight:650}nav{display:flex;gap:.25rem}
nav a{padding:.35rem .65rem;color:#34536c;border-radius:.35rem}nav a[aria-current]{background:#193c53;color:white;text-decoration:none}
svg{display:block;width:100%;height:auto;background:#eaf3f7;border:1px solid #ccdce3;border-radius:.45rem}
path{fill:#becfd2;stroke:white;stroke-width:.35}circle{fill:#ad412f;fill-opacity:.86;stroke:white;stroke-width:1;cursor:pointer}
a:focus circle,a:hover circle{fill:#782617;stroke:#172f3d}table{border-collapse:collapse;width:100%;background:white}td,th{text-align:left;padding:.45rem .8rem;border-bottom:1px solid #dae2e7}
td:last-child,th:last-child{text-align:right}tr:target{background:#fff0ce}small{color:#435866}</style>
<header><h1>Visitor cities</h1><nav aria-label="Date range">${links}</nav></header>
<p><strong>${total} page views</strong> · ${mapped} mapped · Beijing time (UTC+8)</p>
<svg viewBox="0 0 720 360" aria-label="World map of approximate visitor cities"><path d="${land}"/>${dots.reverse().join("")}</svg>
<p><small>Dots show approximate network locations. Select a dot to see its city and page views.</small></p>
${rows.length ? '<table><thead><tr><th>City, region, country</th><th>Page views</th></tr></thead><tbody>' + table.join("") + '</tbody></table>' : '<p>No visits recorded for this period.</p>'}</html>`;
}

export default {
  async fetch(request, env, ctx) {
    const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
    const owner = env.OWNER_EMAIL?.trim().toLowerCase();
    const identity = owner && ctx.access ? await ctx.access.getIdentity() : null;
    if (!identity?.email || identity.email.toLowerCase() !== owner) return new Response(null, { status: 403, headers });
    const url = new URL(request.url);
    if (url.pathname !== "/") return new Response(null, { status: 404, headers });
    if (request.method !== "GET") return new Response(null, { status: 405, headers });
    const days = Number(url.searchParams.get("days") ?? 7);
    if (!periods.has(days)) return new Response("Unknown date range", { status: 400, headers });
    const { results } = await env.DB.prepare(`
      SELECT city, region, country, avg(latitude) AS lat, avg(longitude) AS lon, sum(views) AS views
      FROM city_days WHERE day BETWEEN date('now', '+8 hours', ?) AND date('now', '+8 hours')
      GROUP BY country, region, city ORDER BY views DESC, country, region, city
    `).bind("-" + (days - 1) + " days").all();
    return new Response(renderMap(results, days), { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  },
};
