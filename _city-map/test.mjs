import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import collector from "./collect.mjs";
import report from "./report.mjs";

test("city collection, owner authorization, map links and Beijing calendar ranges", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
  const db = { prepare(query) {
    const statement = sql.prepare(query);
    return {
      run: () => statement.run(),
      bind: (...args) => ({
        run: () => statement.run(...args),
        all: () => ({ results: statement.all(...args) }),
      }),
    };
  } };
  const env = { DB: db, OWNER_EMAIL: "owner@example.test" };
  const send = (origin, cf) => {
    const request = new Request("https://collector.example/visit", { method: "POST", headers: { Origin: origin } });
    return collector.fetch(Object.assign(request, { cf }), env);
  };
  const home = "https://liyuande.github.io";
  const city = { country: "CN", region: "Beijing", city: "Beijing", latitude: "39.90", longitude: "116.4" };
  assert.equal((await send("http://localhost", city)).status, 403);
  assert.equal((await collector.fetch(new Request("https://collector.example/"), env)).status, 404);
  for (const cf of [city, city, {}, { ...city, city: "Missing coordinates", longitude: "" }]) {
    assert.equal((await send(home, cf)).status, 204);
  }
  const url = new Request("https://report.example/?days=1");
  const login = email => ({ access: { getIdentity: async () => ({ email }) } });
  for (const ctx of [{}, login("other@example.test")]) {
    assert.equal((await report.fetch(url, env, ctx)).status, 403);
  }
  const owner = login(env.OWNER_EMAIL);
  assert.equal((await report.fetch(url, { DB: db }, owner)).status, 403);
  const response = await report.fetch(url, env, owner);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  const rendered = await response.text();
  assert.match(rendered, /4 page views<\/strong> · 2 mapped/);
  assert.match(rendered, /Beijing, Beijing, CN · 2 views/);
  assert.equal(rendered.match(/<circle /g).length, 1);
  for (const age of [1, 7, 29, 30]) {
    sql.prepare("INSERT INTO city_days VALUES (date('now', '+8 hours', ?), 'T', '', '', NULL, NULL, 1)").run("-" + age + " days");
  }
  for (const [days, total] of [[1, 4], [7, 5], [30, 7]]) {
    const page = await report.fetch(new Request("https://report.example/?days=" + days), env, owner);
    assert.ok((await page.text()).includes(total + " page views"));
  }
  await collector.scheduled({}, env);
  assert.equal(sql.prepare("SELECT sum(views) AS n FROM city_days").get().n, 7);
  sql.close();
});
