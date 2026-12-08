const homepage = "https://liyuande.github.io";
const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": homepage };

function coordinate(value, limit) {
  if (value == null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? Math.round(n * 10) / 10 : null;
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/visit") return new Response(null, { status: 404 });
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (request.headers.get("Origin") !== homepage) return new Response(null, { status: 403 });

    const cf = request.cf ?? {};
    const city = cf.city || "";
    await env.DB.prepare(`
      INSERT INTO city_days VALUES (date('now', '+8 hours'), ?, ?, ?, ?, ?, 1)
      ON CONFLICT (day, country, region, city) DO UPDATE SET views = views + 1,
        latitude = coalesce(city_days.latitude, excluded.latitude),
        longitude = coalesce(city_days.longitude, excluded.longitude)
    `).bind(cf.country || "", cf.region || "", city,
      city ? coordinate(cf.latitude, 90) : null, city ? coordinate(cf.longitude, 180) : null).run();
    return new Response(null, { status: 204, headers });
  },
  async scheduled(event, env) {
    await env.DB.prepare("DELETE FROM city_days WHERE day < date('now', '+8 hours', '-29 days')").run();
  },
};
