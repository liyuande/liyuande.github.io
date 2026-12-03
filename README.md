# Yuan Li's academic homepage

## Local preview

Open `index.html` in a browser. The page, portrait, styles, and navigation script load directly from disk. This preview works offline and requires no server.

## Editing the site

Edit the profile, news, publications, education, and honors in `index.html`. Update the layout in `styles.css` and the portrait in `assets/yuan-li.jpg`. The DOI and conference links in the publication titles lead to the respective paper records.

## Template

This site is based on the [AcadHomepage](https://github.com/RayeRen/acad-homepage.github.io) template.

## Private analytics preview

Run `python preview.py` from this directory (Python 3.9+). Open [the homepage](http://127.0.0.1:8765/) for a counted visit and [the owner dashboard](http://127.0.0.1:8766/) to see the results. Both ports listen only on this computer. The dashboard uses the username `admin` and a generated password in `%LOCALAPPDATA%\YuanLiHomepage\admin-password.txt` on Windows. The startup message shows the exact file path. Restarting the server preserves the password and the SQLite database. Press Ctrl+C to stop a foreground session.

Each successful homepage GET counts once, including refreshes. Assets, section jumps, dashboard requests, HEAD requests, and recognizable crawler user agents are excluded. The dashboard shows daily totals for the last 30 Beijing calendar dates and the latest 100 visits with their timestamps and connection IPs. Daily totals persist. IP records older than 30 days are cleared on startup, hourly while running, and before showing the dashboard. Credentials and records stay outside the checkout.

Opening the HTML file directly or serving the static files on GitHub Pages bypasses this service. During local preview the connection IP is normally `127.0.0.1`. Counting future public traffic requires routing homepage requests through a deployed backend and configuring its trusted proxy, if any. The local preview ignores forwarding headers.
