# IGNOU location data: what exists (researched 2026-11-30)

## Regional Centres (RCs)
- **Official count:** ignou.ac.in/pages/181 says 67 RCs: 56 civilian ones listed by state and zone (names only, no addresses), plus 6 Army, 4 Navy and 1 Assam Rifles "recognised" RCs.
- **RC list with links:** the sidebar on ignou.ac.in/pages/224 lists **54** RCs, each with its own site (`rc<name>.ignou.ac.in`). All 54 returned HTTP 200 on 2026-11-30.
- **The two official lists disagree.** Page 181 names Bhopal, Bijapur and Bhubaneshwar, which have no site in the sidebar. The sidebar has Angul, which page 181 does not list. Treat the 54 sites as the working set and keep the rest flagged.
- **The RC pages on ignou.ac.in (224 onward) are empty.** Their template doesn't render (raw Thymeleaf placeholders show in the HTML). The data lives on the RC subdomains.
- **Per-RC data on the subdomains** (shared CMS):
  - `/address/1`: free-text address, phone, email. Present on all 54, but formats vary. Only 26 have an email that is easy to parse.
  - **Addresses can be stale.** RC Delhi-1's `/address/1` says Jasola (Periyar Centre), but its own April 2025 LSC PDF gives J-2/1 Mohan Cooperative Industrial Estate, Mathura Road. Each address needs a manual check.
  - `/programmes/list`: an HTML list of programmes the RC offers.
  - **Jurisdiction:** 23 of 54 home pages link a "Jurisdiction" page (districts covered). The format varies.
- **Not found:** the 11 Army, Navy and Assam Rifles recognised RCs have no sites in this list.

## Learner Support Centres (LSCs, "study centres", 2,000+)
- **Format:** 42 of 54 RCs publish the LSC list as a **PDF**, 3 as HTML, and 9 have no link on the home page.
- **Sample PDFs have a text layer** (`pdftotext` works). They give LSC code, name, address, coordinator, phone and, in some (Delhi-1, Aizawl), the **programmes activated per LSC**.
- **Layouts differ per RC** (table columns, wrapping). Parsing would need about 42 different handlers or a lot of manual cleaning.
- **Dates vary:** Delhi-1 is "as on April 2025", Aizawl was "updated 22.4.2022".
- **Addresses** are college names plus locality. Geocoding about 2,000 of them with Nominatim would give mixed quality (many will only resolve to town level).

## Boundaries / basemap (if a choropleth or jurisdiction view is built)
- India states and districts: `yashveeeeeeer/india-geodata` (CC BY 4.0, PMTiles/parquet). Record the boundary vintage, and note that government source terms apply.
- Basemap: OSM-based (OpenFreeMap vector tiles with MapLibre, or OSM raster with Leaflet). Attribution goes on the map. Delivered in EPSG:4326.

## Feasibility per map option
| Option | Data | Effort | Reliability |
|---|---|---|---|
| A. RC map (54 points, address/phone/email, programmes offered, jurisdiction where published) | 54 sites, scrapeable | low: scrape + **manually checked** geocodes (54) | high for location; jurisdiction only for 23 RCs |
| B. Study-centre finder by programme | 42 heterogeneous PDFs, some 2022 | high | medium-low (stale lists, town-level geocodes) |
| C. Jurisdiction choropleth by district | 23 RCs publish jurisdiction text; needs district matching | medium | partial coverage |
