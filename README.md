# Yuan Li's academic homepage

## Local preview

Open `index.html` in a browser. The page, portrait, styles, and navigation script load directly from disk. This preview works offline and requires no server.

## Editing the site

Edit the profile, news, publications, education, and honors in `index.html`. Update the layout in `styles.css` and the portrait in `assets/yuan-li.jpg`. The DOI and conference links in the publication titles lead to the respective paper records.

## Design credits

The page adapts Yi Ren’s [AcadHomepage](https://github.com/RayeRen/acad-homepage.github.io) layout and the typography, author sidebar, and publication list used on [Lixin Liu’s homepage](https://github.com/LLXSD/LLXSD.github.io). The static HTML and local stylesheet work without a Jekyll build. The template’s MIT notice is in [licenses/AcadHomepage.txt](licenses/AcadHomepage.txt).

## Future private analytics

The local preview collects no analytics. When the site goes online, a backend or hosting service with access logs can count successful page requests by day. Exclude image, stylesheet, script, and bot requests from page-view totals. Counting clicks on individual paper links would require a separate event.

If IP information is needed, collect it on the serving infrastructure and store it separately from the website files. Limit access to the logs and reports to the site owner through an authenticated dashboard. Decide whether truncated IPs suffice and how long the logs should be kept before enabling collection.
