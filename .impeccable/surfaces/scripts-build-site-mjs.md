---
version: 1
slug: "scripts-build-site-mjs"
primary_target: "scripts/build_site.mjs"
related_targets: ["site/style.css","site/search.js"]
---

# Surface: IGNOU Study Finder (all generated pages: home, course, programme, school, map, about, coverage)

Mode: Operate. Audience: anxious IGNOU students on low-end Android phones over slow data, plus helpers and study-centre staff. Task: type a code and get to a working PDF, or learn plainly that IGNOU has none. Constraints: static pages, under 150 KB first load, works without JS (search excepted), WCAG AA, Hindi-ready labels.

## Direction contract

THESIS: Every course page is the cover of its own exam booklet, with link health stamped on the back. Refuses the blue-header portal with a card grid, and the cluttered ad-mirror.

OWN-WORLD: Flat cover-board colour fields, one saturated stock per school and never a gradient or shadow. Ink-black type on white "back cover" pages. Course codes set huge in a heavy condensed face inside ruled exam-form character cells. Status shown as rubber-stamp marks (green WORKING, red NOT WORKING, grey MISSING) with the check date. Tables at one size, with rank from weight, capitals and reversed plates. Black rules, square corners.

STORY: The student recognises the booklet-cover language they already know. They type their code into the cells, land on a cover in their school's colour, and scroll to the back-cover table. Every row says plainly whether IGNOU's file works today. They tap Download, which sits alone in its cell.

FIRST VIEWPORT: Home: a white sheet with the site name small at the top-left. The search box is the cover title: a full-width ruled field in the condensed face at about 2.5rem on phones, with a hint line below and one primary result list that appears as you type. Under it, a shelf of school "spines" (flat colour strips with condensed names). Course page: a full-bleed school-colour cover, the code in cells at about 18vw (max 7rem), title and credits beneath, and programme chips. The papers table starts within the first 600px on a 390px-wide phone.

FORM: Guide-Book Cover (exam-help booklet covers), position 7 on my ordered list, seed key 4f6d6261. Signature interaction: as you type, characters fill the cells, and matching results render as coloured spines that ink in the matched characters. Motion: a 150 ms stamp-press on status marks when results update. Reduced motion turns it off.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Adaptations (recorded after finish review)
- Dark mode follows the OS setting (prefers-color-scheme). The back cover inverts to an ink ground and the cover stock stays the same. Reason: students often study at night on phones that are set to dark; a white page at full brightness is harsh there. The contract's "ink on white" stays the default.
