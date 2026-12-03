---
name: IGNOU Study Finder
description: Every course page is the cover of its own exam booklet, with link health stamped on the back.
colors:
  ink: "#141414"
  paper: "#ffffff"
  sheet: "#f2f2ef"
  mute: "#4d4d4d"
  highlighter: "#ffc20e"
  ok: "#0a6b34"
  ok-bg: "#e3f1e8"
  bad: "#b3121d"
  bad-bg: "#fbe7e8"
  gap: "#5c5c5c"
  gap-bg: "#ececea"
  placeholder: "#8a8a86"
  dark-ink: "#f2f2ef"
  dark-paper: "#121212"
  dark-sheet: "#1c1c1c"
  dark-mute: "#b8b8b4"
  dark-ok: "#5fd28e"
  dark-ok-bg: "#10261a"
  dark-bad: "#ff8a8f"
  dark-bad-bg: "#2c1214"
  dark-gap: "#a9a9a6"
  dark-gap-bg: "#242424"
  stock-0: "#E4002B"
  stock-1: "#FFC20E"
  stock-2: "#00843D"
  stock-3: "#0057B8"
  stock-4: "#F26522"
  stock-5: "#7B2D8E"
  stock-6: "#00A3AD"
  stock-7: "#C4126F"
  stock-8: "#8DC63F"
  stock-9: "#1B365D"
  stock-10: "#7A4A2A"
  stock-11: "#F7A600"
  stock-12: "#006F44"
  stock-13: "#2E9BD6"
  stock-14: "#6D2077"
  stock-15: "#E35205"
  stock-16: "#00778B"
  stock-17: "#55626B"
  stock-18: "#F49AC1"
  stock-19: "#8C6D1F"
  stock-20: "#4B3F99"
  stock-none: "#3d3d3a"
typography:
  display:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(2.6rem, 15vw, 6rem)"
    fontWeight: 400
    lineHeight: 1
  display-long:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(1.8rem, 9vw, 4rem)"
    fontWeight: 400
    lineHeight: 1
  field:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(2.5rem, 10vw, 4rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(2.2rem, 10vw, 4.4rem)"
    fontWeight: 400
    lineHeight: 0.95
  headline-programme:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(1.7rem, 7vw, 3.2rem)"
    fontWeight: 400
    lineHeight: 1.02
  headline-label:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "clamp(1.15rem, 4.2vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1
  title-plate:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1
  title-sub:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.1
  title-course:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Noto Sans Devanagari, sans-serif"
    fontSize: "clamp(1.2rem, 4.6vw, 1.75rem)"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Noto Sans Devanagari, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  table:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Noto Sans Devanagari, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Noto Sans Devanagari, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
  stamp:
    fontFamily: "Anton, Arial Narrow, Roboto Condensed, sans-serif-condensed, Impact, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.06em"
rounded:
  none: "0px"
spacing:
  gutter: "clamp(1rem, 4vw, 2rem)"
  wrap: "60rem"
  chip-gap: "0.4rem"
  row: "0.55rem"
  section: "2.2rem"
components:
  button-download:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0.5rem 0.9rem"
    height: "44px"
  button-download-hover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  field-search:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.field}"
    rounded: "{rounded.none}"
    padding: "0.55rem 0.7rem 0.45rem"
    width: "100%"
  select-filter:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.5rem 0.6rem"
    height: "44px"
  stamp-ok:
    backgroundColor: "{colors.ok-bg}"
    textColor: "{colors.ok}"
    typography: "{typography.stamp}"
    padding: "0.3rem 0.45rem 0.26rem"
  stamp-bad:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad}"
    typography: "{typography.stamp}"
    padding: "0.3rem 0.45rem 0.26rem"
  stamp-gap:
    backgroundColor: "{colors.gap-bg}"
    textColor: "{colors.gap}"
    typography: "{typography.stamp}"
    padding: "0.3rem 0.45rem 0.26rem"
  chip-fact:
    rounded: "{rounded.none}"
    padding: "0.2rem 0.55rem"
  chip-link:
    rounded: "{rounded.none}"
    padding: "0.2rem 0.55rem"
  plate:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.title-plate}"
    padding: "0.6rem 0.8rem"
  spine:
    padding: "0.7rem 0.8rem 0.6rem"
  note:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "0.7rem 0.9rem"
---

# Design System: IGNOU Study Finder

## Overview

**Creative North Star: "The Guide-Book Cover"**

Every course, programme and school page is the cover of a cheap exam-help booklet: a full-bleed field of flat cover-board in the school's own colour, the course code set huge in a heavy condensed face inside ruled exam-form character cells. Turn the page and you are on the back cover, ink on white, where a single-size table lists every paper and the health of each link is stamped on in rubber-stamp marks. The student already knows this language from the booklets sold outside study centres; the system borrows it so the site reads as a tool, not a portal.

Density is high and plain. Rank comes from weight, capitals and reversal, not from a ladder of sizes. Everything is flat: square corners, black rules, no gradients, no drop shadows. The only imperfection is deliberate and physical: stamps sit a degree or two off true, and school spines on the shelf stagger like a stack of booklets that never lines up. The system refuses the blue-header university portal with a card grid, and the cluttered ad-mirror.

Dark mode follows the OS. The back cover inverts to an ink ground; the cover stock stays the same, because a printed cover does not change colour at night.

**Key Characteristics:**
- One flat, saturated cover stock per school (21 stocks), text colour picked by contrast, never a gradient.
- Codes in ruled character cells, in Anton, uppercase.
- Link health as rotated rubber stamps: green WORKING, red NOT WORKING, grey MISSING, each with its check date.
- Back-cover tables at one type size; reversed ink plates head each section.
- Square corners and black rules everywhere; depth is never simulated.
- One primary action per row: the Download button, alone in its cell.

## Colors

A white-and-ink back cover carrying 21 saturated school stocks, three stamp inks, and one highlighter yellow.

### Primary
- **School Cover Stock** (stock-0 to stock-20; stock-none for unassigned): the full-bleed cover of course, programme and school pages, the school spines on the home shelf, and the small swatch beside each search result. Each school owns one stock, assigned by school order. The text on it (`--on`) is chosen at build time as whichever of white or ink contrasts more; every pair clears 4.8:1.

### Secondary
- **Highlighter Yellow** (highlighter): the marker that inks matched characters in search swatches, the filled cells of the live search preview, text selection, and the map's active centre pins. Text on it is always ink, in both modes.

### Tertiary
- **Stamp Green** (ok on ok-bg): WORKING stamps, the home ledger's headline stamp, and the filled portion of coverage bars.
- **Stamp Red** (bad on bad-bg): NOT WORKING stamps, zero counts in tables, the empty portion of coverage bars, and the text caret in inputs.
- **Stamp Grey** (gap on gap-bg): MISSING stamps (no file published by IGNOU).

### Neutral
- **Ink** (ink): all text, every rule and border, the Download button, and reversed plates.
- **Paper** (paper): the back-cover page ground and the field background.
- **Sheet** (sheet): the faintly warm ground of notes, the map frame, and the scrollbar track.
- **Mute** (mute): secondary text: table headers, hints, footers, small print.
- **Placeholder Grey** (placeholder): the example code shown in the empty search field; display-size only.
- **Dark set** (dark-*): the inverted back cover under `prefers-color-scheme: dark`. Ink and paper swap to a near-white on near-black; stamp inks lighten and their grounds darken. Stocks are unchanged.

### Named Rules
**The One Stock Rule.** A school's pages, spine and search swatch all use that school's single stock. Never mix two stocks on one surface, and never tint, fade or gradient a stock.

**The Stamp Ink Rule.** Green, red and grey mean link status and nothing else. Don't borrow them for decoration, links or emphasis.

## Typography

**Display Font:** Anton (subset, uppercase and digits only), falling back to Arial Narrow, Roboto Condensed, Impact.
**Body Font:** the system UI stack (system-ui, Segoe UI, Roboto, Noto Sans, Noto Sans Devanagari).

**Character:** a poster-weight condensed face that shouts the code, paired with the phone's own sans for everything that must be read quickly. Numerals are tabular throughout.

### Hierarchy
- **Display** (Anton 400, clamp(2.6rem, 15vw, 6rem), 1): the course code in cells on a cover. Codes over nine characters use the long size (clamp(1.8rem, 9vw, 4rem)).
- **Field** (Anton 400, clamp(2.5rem, 10vw, 4rem), 1.05, 0.02em): the text typed into the home search field. The search box is the cover title.
- **Headline** (Anton 400, clamp(2.2rem, 10vw, 4.4rem), 0.95, max 14ch): the page title on non-cover pages (schools, centres, coverage, about). On home the same class shrinks to a field label (clamp(1.15rem, 4.2vw, 1.5rem)).
- **Programme name** (Anton 400, clamp(1.7rem, 7vw, 3.2rem), 1.02, max 22ch): the programme title on programme covers.
- **Plate** (Anton 400, 1.5rem, 1): reversed section heads on the back cover, with a system-font bold aside (0.85rem).
- **Sub / results head** (Anton 400, 1.05rem, 1.1, ruled beneath): sub-sections, result groups, archive toggles, map popup names.
- **Course title** (system 700, clamp(1.2rem, 4.6vw, 1.75rem), 1.2, max 34ch, balanced): the course name under the code on a cover.
- **Body** (system 400, 1rem, 1.5): prose capped at 68ch; footer at 0.88rem capped at 70ch.
- **Table** (system, 0.95rem): every table cell. Session and code cells switch to Anton at about 1.1rem.
- **Label** (system 700, 0.78rem, 0.04em, uppercase, mute): table column headers.
- **Stamp** (Anton 400, 0.82rem, 0.06em, uppercase): status marks.

### Named Rules
**The One Table Size Rule.** Rows in a table share one size. Rank inside a table comes from weight, capitals, Anton for codes and sessions, and reversal, never from a bigger font.

**The Capitals-Only Display Rule.** Anton is subset to uppercase and digits; it is always set uppercase. Lowercase or long sentences belong to the system stack.

## Layout

A single centred column (max 60rem) with a fluid gutter (clamp(1rem, 4vw, 2rem)). Covers bleed full width while their content stays in the column. Mobile-first: the course cover, title, chips and the start of the papers table fit inside the first 600px on a 390px phone.

Sections on the back cover are separated by plates with 2.2rem above; rows use about 0.55rem vertical padding; chips sit 0.4rem apart. Below 40rem, each table row becomes a two-column grid (session and stamp on top, description, then the Download button full width on its own line); there are no cards. Regional centres list in one column, two from 44rem. The map is min(68vh, 560px) high, framed by a 3px ink rule, tiles greyscaled so only the yellow pins carry colour.

The home ledger is a ruled block (3px above and below) holding one large tilted green stamp with the site-wide working count and a short explanation that inlines real stamps.

## Elevation & Depth

Flat. There are no drop shadows, no gradients and no blur anywhere, including the map popups (their library shadow and radius are explicitly removed). Depth is expressed only by reversal (ink plates, cover stock against white) and by rule weight: 3px for structural frames (masthead, field, ledger, map, footer), 2px for section and chip borders, 1px between rows.

### Named Rules
**The Printed Board Rule.** Surfaces are printed, not lifted. The only `box-shadow` in the system is the inset 2px ring that thickens the search field's border on focus.

## Shapes

Square corners everywhere (0px), including inputs and selects, whose native rounding is reset. The recurring silhouette is the ruled cell: a box whose border is 0.045em of the type size, cells overlapping by one border so they share rules like an exam form. The only off-axis forms are stamps (rotated between -0.6 and -2.6 degrees, varied by row so they look hand-pressed) and the ledger stamp (-1.5 degrees). School spines stagger their edges by 0.5 to 1.8rem in a repeating pattern; the text inside stays aligned.

## Components

### Buttons
Heavy and singular: one per row, always the download.
- **Shape:** square (0px), 2px ink border, min height 44px.
- **Primary (Download):** ink ground, paper text, 700 weight, padding 0.5rem 0.9rem, a 16px inline SVG download arrow and the file size in a lighter small.
- **Hover / Active:** inverts to paper ground with ink text; pressing nudges it down 1px. On phones it spans the row's full width.
- **Report:** a plain 0.85rem underlined text link beside the button, never a second button.

### Chips
- **Fact chips:** plain facts on the cover (credits, course type, course count): 2px border in the cover's text colour, 700 weight at 0.85rem, transparent ground.
- **Link chips:** chips that go somewhere (school, programme) are reversed: solid in the cover's text colour with the stock as text. Underline appears on hover. A chip is reversed if and only if it is a link.

### Cards / Containers
There are no cards. Containers are:
- **Plate:** a full-width ink bar with paper Anton text heading each back-cover section.
- **Note:** a 2px ink-ruled box on the sheet ground, padding 0.7rem 0.9rem, for caveats.
- **Empty result:** a 2px ruled box, padding 0.8rem.

### Inputs / Fields
- **Search field:** full width, Anton at display size, 3px ink border, square, paper ground, red caret, native cancel button removed.
- **Focus:** the border thickens inward (inset 2px ring); no glow, no colour change.
- **Select (centres filter):** system 600 at 1rem, 2px ink border, square, min height 44px.
- **Focus everywhere else:** a 3px solid outline in the current text colour, offset 3px.

### Navigation
A masthead with a 3px ink rule beneath: the brand in Anton at 1.35rem with a small system-font "Unofficial student aid" tag, and five text links (600 weight, 0.95rem). Links have no underline at rest; hover and the current page show a 0.14em underline. On phones the links wrap beneath the brand. A skip link appears on focus.

### Exam-Form Cells (signature)
The code is broken into one ruled cell per character; hyphens get narrow cells. In the live search preview at 1.9rem, typed characters fill their cell with highlighter yellow and empty cells show a faint 30% border. With motion allowed, a filled cell presses in from 115% scale.

### Status Stamp (signature)
Anton capitals in the status ink, a 2px border in the same ink, a pale ground of the same hue, the check date as a slightly faded suffix. Rotated off true, varied per row. With motion allowed, stamps in fresh search results press in over 150ms from 112% scale; reduced motion removes it.

### School Spine and Swatch (signature)
Spines are full-width strips of a school's stock with the name in Anton and the programme count in bold system type, 2px apart, edges staggered. Search results lead with a swatch: a small block of the result's stock with its code in Anton, matched characters marked in highlighter yellow.

## Do's and Don'ts

### Do:
- **Do** give every school surface its single flat stock and let the build pick white or ink text by contrast.
- **Do** set codes, sessions, plates and stamps in Anton, uppercase; keep sentences in the system stack.
- **Do** show link status with a stamp carrying its check date, and keep broken and missing items listed.
- **Do** keep one size per table and rank with weight, capitals and reversal.
- **Do** use 3px rules for frames, 2px for sections and chips, 1px between rows.
- **Do** keep touch targets at 44px minimum and the Download button alone in its cell.

### Don't:
- **Don't** use gradients, drop shadows, blur or rounded corners on any surface.
- **Don't** use stamp green, red or grey for anything except link status.
- **Don't** build card grids or a blue portal header; lists are ruled rows and spines.
- **Don't** add a second filled button to a row; secondary actions are text links.
- **Don't** reverse a chip that isn't a link.
- **Don't** change cover stocks in dark mode; only the back cover inverts.
