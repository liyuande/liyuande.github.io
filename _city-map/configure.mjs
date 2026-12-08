// Generate Wrangler configs for the two Workers sharing the same D1 database.
import { writeFileSync } from "node:fs";

const id = process.argv[2];
if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id ?? "")) {
  throw new Error("Usage: node configure.mjs <D1 database UUID>");
}
for (const [entry, name] of [["collect", "yuan-li-city-collect"], ["report", "yuan-li-city-map"]]) {
  const config = {
    name,
    main: entry + ".mjs",
    compatibility_date: "2026-12-01",
    workers_dev: true,
    preview_urls: false,
    observability: { enabled: false },
    d1_databases: [{ binding: "DB", database_name: "yuan-li-city-visits", database_id: id }],
  };
  if (entry === "collect") config.triggers = { crons: ["5 16 * * *"] };
  writeFileSync(new URL(entry + ".local.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
}
