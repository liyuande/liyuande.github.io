# Private visitor city map

The public Worker accepts a homepage view at `POST /visit`. It reads city-level geolocation from the incoming Cloudflare request. D1 holds only daily city totals and rounded coordinates. Missing locations still count toward the total. A scheduled cleanup keeps 30 Beijing calendar dates. Origin checks exclude ordinary requests from other websites. Refreshes and automated visits can affect counts.

The report Worker renders its map, date filters and city table in one authenticated HTML response. It checks the identity supplied by Cloudflare Access against its private `OWNER_EMAIL` binding before querying D1. The land outline is bundled from [Natural Earth's public-domain 1:110m land dataset](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).

## Deployment

Run these commands in this directory with Wrangler 4. From a signed-in Cloudflare account, create the database once with `wrangler d1 create yuan-li-city-visits`. For an existing installation, use the same database ID. Generate both local deployment configs with `node configure.mjs <database-uuid>`.

```sh
wrangler d1 execute DB --remote --config collect.local.json --file schema.sql
wrangler deploy --config report.local.json
wrangler secret put OWNER_EMAIL --config report.local.json
wrangler deploy --config collect.local.json
```

Enter the owner's full email address at the secret prompt. Under **Workers & Pages → yuan-li-city-map → Access**, protect **All traffic** with an allow policy restricted to that individual email. Enable email one-time PIN as an identity provider if needed. The collector must accept public writes. Neither Worker exposes a public read API.

After verifying the report requires login, set the homepage's `city-collector` meta tag to the actual HTTPS collector URL ending in `/visit`. Only the production homepage sends a request. Open the report Worker's URL to view the map. The existing local Python dashboard reports local preview traffic separately.

Run `node --test test.mjs` using Node 24 to check the two handlers and SQL against a temporary in-memory database.
