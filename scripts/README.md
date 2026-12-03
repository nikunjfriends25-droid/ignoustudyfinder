# Scripts (run from any folder; they chdir to the project root)

Node 22.19+ (no packages). eGyanKosh's missing TLS intermediate is handled automatically by `_setup.mjs`
(cached in `data/egyankosh_chain.pem`, verification stays on).

| Order | Command | What it does | Output |
|---|---|---|---|
| 1 | `node scripts/scrape_catalog.mjs` | IGNOU programme + course catalogue | `data/catalog.json`, `programmes.csv`, `courses.csv` |
| 2 | `node scripts/collect_papers.mjs --conc=4` | All question-paper links, June 2010 to now, each verified. Resumable. Run after every new exam session. **Do not use `--current-only` for the real data: it rewrites papers.json with the 4 newest sessions only.** | `data/papers.json`, `link_status.json`, `papers_report.txt` |
| 3 | `node scripts/collect_materials.mjs --conc=2 --delay=400` | Crawl eGyanKosh, verify every file. Resumable (re-run if it stops). `--school=<id>` for one school. | `data/materials.json.gz` |
| 4 | `node scripts/verify_links.mjs` | Re-check every known link (weekly, also in the GitHub Action) | `data/status.json`, `status_summary.txt` |
| 5 | `node scripts/build_site.mjs` | Build the static site | `dist/` |

Preview locally: `python -m http.server 8080 -d dist`, then open http://localhost:8080

Self-check for code normalisation: `node site/norm.js`

`mirror_papers.mjs` downloads files for a backup mirror. On hold (no backup hosting decided yet).

Calendar: `node scripts/collect_calendar.mjs` reads IGNOU's announcements (and recent notice PDFs via `pdftotext`) into `data/calendar.json`. It runs daily in the GitHub Action; history is merged, never dropped.
Regional centres: `node scripts/collect_rcs.mjs` (hand fixes in `data/geo/rc_overrides.json`), then `node scripts/_verify_rcs.mjs` to confirm every shown email/phone/PIN is on the live RC page.
