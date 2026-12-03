# IGNOU Study Finder: accuracy audit, 30 Nov 2026

This was an independent, read-only check against the live official sources: www.ignou.ac.in, webservices.ignou.ac.in, egyankosh.ac.in and the regional centres' own sites (rc*.ignou.ac.in). No project file was edited. Only this report was written.

**What was audited.** The site was rebuilt twice while the audit ran (dist/stats.json `built` went from 17:31Z to 17:41Z to 17:45Z, and `data/geo/regional_centres.json` changed at 23:08 and again at 23:14 IST). I compared built pages against a snapshot taken at build `2026-11-30T17:41:30Z`. Section 4 was then re-run on the 23:14 data, and the issues listed there are the ones that are still present in that latest data. Data files used: papers.json (21:37), catalog.json (19:38), materials_17.json (20:36).

**Method.** Files were tested with the project's own rule: a GET with `Range: bytes=0-1023` must return 200 or 206, and the body must start with `%PDF-`, `PK` or `Rar!`. Requests ran at most 2 at a time with at least 600 ms between them. Nominatim was queried at 1 request every 1.2 s with a descriptive User-Agent. eGyanKosh was reached through `scripts/_setup.mjs`, with TLS verification left on. Random samples used a fixed seed. Audit scripts and raw results are in the session scratchpad, not in the project.

## Summary

| # | Area | Sample | Result |
|---|------|--------|--------|
| 1a | Paper links vs stored `verified` | 150 papers, stratified across all 33 sessions (4 to 6 per session) | 150/150 agree (0 disagreements; 95% upper bound about 2%) |
| 1b | Stored-broken papers | 20 random `verified:false` | 20/20 still fail at the stored URL, but **2 of the 20 fail only because of a site-side URL bug** (F1) |
| 1c | Paper attached to the right course and session | 30 | 30/30 correct course and session. 1 has a wrong "Combined paper" label (F2) |
| 2a | eGyanKosh file links | 60 random files | 60/60 work and agree with the stored flag. 0 size mismatches |
| 2b | Course material lists vs live eGyanKosh | 10 courses (230 items) | 10/10 have the same items and the same block list. 1 heading differs by a hyphen |
| 3 | Catalogue vs live programme pages | 23 programmes (20 random + PHDCS, PHDRD, PHDHC), 285 course entries | Names 23/23, course codes 285/285 present, periods faithful. **24/285 entries (8.4%) show a title or credits that IGNOU's page for that programme does not say** (F4, F5) |
| 4 | Regional centres, all 54 | 54 contact pages, 54 geo points, 10 programme lists | 54/54 points within 30 km. Contact details incomplete or junky for about 15 RCs (F7, F8). **RC programme lists drop 41.6% of the programmes the RCs list** (F6) |
| 5 | Headline numbers | index, coverage, about | Numbers match how the build computes them, but the paper total double-counts and the "Not working" wording is wrong for 141 links (F3, F9) |

---

## Findings

### F1. 141 working question papers are shown as "IGNOU's file is missing"
- **Severity:** wrong info shown to students (a working file is shown as broken). This is the highest-impact finding.
- **What happens:** On IGNOU's pages, some hrefs contain the HTML entity `&amp;`. `collect_papers.mjs` (lines 42 to 43) builds each URL from the raw href without decoding entities, so the stored URL contains a literal `&amp;`. The server then returns 404, and the check marks the paper `missing`.
- **Count:** all 141 papers in papers.json whose URL contains `&amp;` are stored as broken (reasons: `missing` or `HTTP 500`). None is marked as working.
- **Verified:** I replaced `&amp;` with `&` in 17 of the 141 URLs (15 random ones plus the 2 from sample 1b). All 17 returned 206 and a body starting with `%PDF-`.
  - Example: `dist/c/BFD-007.html`, Dec 2011. The site says "IGNOU's file is missing · Not working 30 NOV 26". The stored URL `.../SOVET/BA-FD&amp;BA-FMP/BFD-007.pdf` gives 404. The decoded URL `https://webservices.ignou.ac.in/pre-question/Question%20Papers%20December%202011/SOVET/BA-FD&BA-FMP/BFD-007.pdf` gives 206 and `%PDF-1.4`.
  - Other verified examples: MSE-002 and MSE-003 Dec 2011 (`PGCSO&PGDSO/`), RSOE-001/002/003 June 2014 (`M.Phill & Ph. D/`), OXE-021 & 022 Dec 2015, OXE-023 & 024 Dec 2013 and Dec 2016, ESO-3&13 Dec 2011, and FCED (Eng. & Tam.) / (Eng. & Mal.) / (Eng. & Kan.) for June 2013 and Dec 2012.
- **Side effect:** the same undecoded entity gets into course codes. 19 course pages have `&AMP;` in the file name and the displayed code, for example `dist/c/FCED(E&AMP;B).html`. Papers whose code is written `X&AMP;Y` attach only to the first course (for example `BCSSI-001&AMP;002` goes on BCSSI-001 and never on BCSSI-002).
- **Fix:** decode HTML entities in the href before calling `new URL()` in `collect_papers.mjs` (at least `&amp;` → `&`), and decode the `file` and `code` fields the same way. Then re-check those 141 URLs. The share of catalogue courses with a working paper does not change (2,085), because the affected courses either have other working papers or are not in the catalogue.

### F2. Set and part numbers are shown as "Combined paper" with another course
- **Severity:** wrong info shown to students (minor: it names a course that does not exist).
- **Example:** `dist/c/BCSL-034.html`, June 2018, file `BCSL-034(P)-S4.pdf`. The site shows "P-S4 · Combined paper: BCSL-034 + S-004". `-S4` is set 4, not course S-004. The same page shows "BCSL-034 + SET-001", "+ P-S-001", and so on. `dist/c/BLIE-227.html` shows "Combined paper: BLIE-227 + I-S-001" and similar.
- **Count (from papers.json, using the site's own `parseCode`):** 3,958 papers parse to more than one code. In 2,706 of them, every extra code starts with `S-`, `SET-`, `P-` or `PART-`, which are set or part markers, not courses. The single most common extra code prefix is `S` (1,815).
- **Fix:** in `site/norm.js` `parseCode`, do not treat `S`, `SET`, `P`, `PART`, `I` or `II` followed by a number as course tokens. Alternatively, show "Combined paper" only when at least two of the codes are real catalogue courses.

### F3. "Not working means IGNOU sent an empty file or an error" is not true for every broken link
- **Severity:** wrong info shown to students. On index.html, the "Broken ones stay listed, so you know the gap is IGNOU's" claim is false for the 141 links in F1, where the fault is on this site's side.
- **Fix:** fix F1. The wording can then stay.

### F4. Programme pages show credits that IGNOU's page for that programme does not state
- **Severity:** wrong info shown to students.
- **Cause:** `build_site.mjs` keeps a single title and credits value per course code (`c.title ||=`, `c.credits ||=`), taken from the first programme that lists the course. Every programme page then shows that one value, whatever its own IGNOU page says.
- **Verified live:**
  - `p/BAEGH.html`: BPYG-171. IGNOU says **4** credits, site says **6**. The site also shows the title in Hindi ("अनुप्रयुक्त नीतिशास्त्र") where IGNOU's BAEGH page says "Applied Ethics".
  - `p/BAEGH.html`: ONR-003. IGNOU says **4**, site says **6**.
  - `p/DEVMT.html`: BHC-012 Event Planning. IGNOU says **1**, site says **4**.
  - `p/MADVSOY.html`: all 11 MDV/MEDS courses have blank credits on IGNOU's MADVSOY page (`Credits: <span></span>`). The site shows 6.
  - `p/PGDIS.html`: 7 MSEI/MSE courses are blank on IGNOU's page. The site shows 4.
  - Also blank on IGNOU's BAPAH and BAUDH pages but shown as 4 on the site: BPAS-184 and BSOS-184.
- **Catalogue-wide (offline, from catalog.json):** in 31 programme-course entries, IGNOU states credits that differ from what the site shows. In 170 more entries, IGNOU leaves credits blank and the site fills them in from another programme.
- **Fix:** keep title and credits per programme entry (`pr.courses.push({ c, per, title: x.title, credits: x.credits })`) and render those on programme pages. Show "n/a" where IGNOU is blank. The course page can show a range or a list if credits vary between programmes.

### F5. Programme pages show a course title from another programme
- **Severity:** cosmetic (it is still IGNOU's own wording, just from another page).
- **Examples:** in the sample, 8 of 285 entries.
  - PGCGPSOL MGPE-008: IGNOU says "Gandhian Approach to Peace and Conflict Resolution", site says "Gandhi Approach to Peace and Conflict Resolutions".
  - BAGS BEVAE-181: IGNOU says "Environmental Studies", site says "Enviornmental Studies" (the typo comes from another programme's listing).
  - BAGS BEGAE-182: IGNOU says "English Communication Skill", site says "English Communication".
  - MADVSOY MDV-103 and MDV-109, PGCGPSOL MGPE-007, BAPAH BPAS-184 and BAUDH BSOS-184 also differ in wording.
- **Catalogue-wide:** 223 entries differ from the title shown.
- **Fix:** the same as F4.

### F6. Regional-centre programme lists miss 41.6% of what each RC lists
- **Severity:** wrong info shown to students. The "Offers programme" filter on centres.html and the "N regional centres offer it" fact on programme pages both undercount.
- **Sample:** 10 RCs (Raghunathganj, Raipur, Delhi-1, Jaipur, Saharsa, Chennai, Shillong, Itanagar, Ahmedabad, Deoghar). Together their `/programmes/list` pages give 606 programme codes. The site keeps 354 of them and drops 252 (41.6%). It adds nothing that the RC page does not list (0 false positives).
- **Why codes are dropped:**
  - (a) Matching is case-sensitive. `collect_rcs.mjs` only matches `[A-Z][A-Z0-9]{2,11}`, so "Master of Commerce (MCom)" never matches MCOM. MCOM was missed at 8 of the 10 RCs, and BSCN(PB) and BSC were missed the same way (14 catalogue codes in total).
  - (b) RCs use older or short codes that are not in the 2026 catalogue, for example MEC, MAH, MTM, MCA, BCA, BCOM, BA, BSW, BTS, DTS, CTS and MA(EDU).
- **Examples:**
  - `p/MCOM.html` says "5 regional centres offer it", but at least 8 of the 10 sampled RCs list MCom (Raghunathganj, Raipur, Delhi-1, Chennai, Shillong, Itanagar, Ahmedabad, Deoghar).
  - `p/MCA_NEW.html` and `p/BCA_NEW.html` show no RC count at all, yet MCA and BCA appear on most RC lists.
- **Correct as published:** Jodhpur and Visakhapatnam really publish an empty programme list.
- **Fix:**
  - Parse the `(CODE)` at the end of each `programmes/detail` link text, uppercased and with spaces removed.
  - Map old codes to catalogue codes with a small alias table (for example MCA→MCA_NEW, BCA→BCA_NEW, MEC→MAEC).
  - Until then, say on centres.html that the list covers only programmes whose RC code matches the current catalogue.

### F7. RC contact details: missing parts (still present in the 23:14 data)
- **Severity:** wrong info shown to students (incomplete contact details).
- **Cause:** the collector stops reading the contact block at a line starting with "Website" and only reads labelled lines, so anything after that line is lost.

| RC | Site shows | RC's own contact page (`<site>/address/1`) also has |
|----|------------|-------------------------------------------|
| Agartala | no email | `rcagartalahelpdesk@ignou.ac.in` |
| Angul | no email | `rcangul@ignou.ac.in` (written "Email < rcangul@ignou.ac.in >") |
| Chennai | no email; 1 phone | `rcchennai@ignou.ac.in`; second line "Admission and MPDD Section : 044-26618040" |
| Karnal | no email, no phone | "rckarnal@ignou. ac.in" (written with a space); "Phone : 0184-2271514" |
| Kolkata | no phone | "Phone (033) 2334 9850" |
| Varanasi | no email, no phone | `rcvaranasi@ignou.ac.in` (+ admission/assignment/project emails); "Landline Numbers : 0542-2368622 / 2369629" |
| Raghunathganj | address has no PIN | "PIN: 742 235" |
| Guwahati | address has no PIN (in the latest data the PIN line sits inside the phone entry) | "Guwahati Assam- 781005" |
| Imphal | helpdesk email missing | `rcimphalhelpdesk@ignou.ac.in` |
| Visakhapatnam | Senior RD phone missing | "0891-2511500 (Phone number of Senior RD)" |
| Bangalore, Panaji | WhatsApp number missing | "Whatsapp No.: 9449337272" / "Whatsapp: 8793866785" (minor) |

- **Matched correctly (no fault):**
  - Jaipur, Pune, Srinagar, Itanagar and Lucknow publish no email, phone or PIN, so their gaps are IGNOU's.
  - Bhagalpur's page really gives a Patna office address, and the site notes this.
  - Raghunathganj's page really lists the same phone number as Kolkata. That looks like a copy-paste on IGNOU's side, but the site reproduces the source faithfully.
- **Fix:** do not stop the block at "Website". Take emails from the whole contact block (including `mailto:` and "Email <...>" forms, and remove spaces inside addresses), and take phone numbers from any line, labelled or not. Add the PIN from a "PIN:" line.

### F8. RC contact details: junk text
- **Severity:** cosmetic.
- **Examples:**
  - Angul's address starts "Angul / Address / IGNOU Regional Centre ...". The menu label "Address" (and "RC Angul" in the 23:08 data) is shown as part of the address.
  - Jorhat's phone entry is "CONTACT NOS: (Student Query/Enquiry)" with no number. The RC page shows no number there either, so the label should be dropped.
  - Visakhapatnam's phone list includes the line "E.Mail: rcvisakhapatnam@ignou.ac.in, dgonipati@ignou.ac.in (", which is truncated email text.
  - Imphal's phone list has an empty first entry, and its second entry includes "Office Hours: Monday to Friday ( 9.30.a.m to 6.p.m)".
  - Phone entries keep extra wording: Raipur "Tel. No.- 0771-2971322/(enquiry),", Jabalpur repeats the same two numbers as "Phone Nos." and "Helpline Number", and Guwahati's phone entry starts with its PIN line.
  - Guwahati's "Office Hourse- Monday to Friday" was in the address in the 23:08 data and is removed in the 23:14 data.
- **Fix:** strip label-only lines and empty lines, and cut phone entries at "Office Hours" or "E.Mail".

### F9. Paper totals double-count combined papers
- **Severity:** cosmetic.
- **Example:** index.html and coverage.html say "67,614 of 68,931". papers.json has 68,905 unique paper URLs, of which 67,592 are verified. The difference (26 entries, 22 of them working) comes from combined papers being counted once for each course they attach to. The session table on coverage.html sums to 67,592 / 68,905, so the same page shows two different totals.
- **Fix:** compute `papers` and `papersOk` from `papersRaw`, the unique list.

### F10. Period labels
IGNOU writes the period as free text. The site's `period()` renders the common forms correctly, except for the cases below.

- **PhD (asked about specifically).**
  - IGNOU's live PHDCS page lists RCS-001 (8 credits), RCSE-001 (4), RCSE-002 (4) and RPE-001 (2), each with the period **"Yearly 1"**. PHDRD (RRD-001, RRD-002) and PHDHC (RHCE-001, RHC-001) also say "Yearly 1".
  - The PHDCS duration section says "Minimum Duration: 36 Months and Maximum Duration: 72 Months". Its fee line reads "Rs. 16,800/- (1 st year) Registration & coursework Fee (16 credits)".
  - So "Year 1" is a **fair rendering**: the coursework does fall in year 1. The only risk is that a bare "Year 1" heading on the programme page could be read as a one-year programme.
  - The snapshot build (17:41Z) already says **"Year 1 coursework"** on PhD programme pages, which removes that risk. Course pages still say just "PHDCS Year 1" (for example `c/RCS-001.html`). That is acceptable.
  - Across the 35 PhD programmes in the catalogue, 21 list no courses. The rest use "Yearly 1", "Year 1", "Annual 1" (PHDTT) or "Semester 1" (PHDUL, PHDJMC, PHDGEOG), and all render correctly. PHDCHE and PHDSW say **"null 1"** on IGNOU and render as "Group 1 (period not stated by IGNOU) coursework". That is accurate but awkward.
- **"null 1" / "null 4" / "null 0" (659 entries).** These literally appear on IGNOU's pages; I verified them live on MCOM, BAPAH, MSCGI and PGCGPSOL.
  - Programme pages render them as "Group N (period not stated by IGNOU)", which is fair.
  - Course pages strip the explanation and show only "Group 1" (for example `c/IBO-001.html`: "PGDIBO Group 1"). That is **cosmetic but misleading**: it reads like a real period or group.
  - **Fix:** show "period not stated" on course pages.
- **Mis-rendered values (cosmetic).**
  - "Six monlhly 1" (an IGNOU typo, 3 entries in CPY) becomes "Group 1 (period not stated by IGNOU)" although it means Semester 1.
  - "1" (PGDAPP) and "2 2" (BAFPS) become "Group N (period not stated by IGNOU)".
  - **Fix:** add `six ?mon` to the semester pattern.
- **Implausible for the level.** Comparing every programme's highest period label with its stated minimum and maximum duration, none exceeds the maximum duration (423 of 424 programmes had a parseable duration).
  - Nine 6-month certificates carry IGNOU's own "Yearly 1" or "Year 1" label: CFN, CFNOL, CNCC, CVG, CUL, CULOL, CBKG, CDM and CPSCM. The site shows "Year 1", which is faithful to IGNOU but odd for a 6-month programme (cosmetic).

### F11. Smaller items
- **Cosmetic:** `c/BWEF-002.html` block heading "Block-3 Media-Preparation and Use". The live eGyanKosh collection is titled "Block-3 Media Preparation and Use".
- **Cosmetic:** Jammu's map point is labelled "locality centroid (OSM Nominatim), hand-checked", but the stored match is the OSM feature "Line: Bantalab - Bari Brhmana Railway Station (23 km)", which is a railway line. The point is 1.4 km from Jammu city centre, inside the 30 km tolerance, but it is not at Bantalab.
- **Cosmetic:** the Bhagalpur point sits at exactly the same coordinates as Patna (25.6093, 85.1506), because IGNOU gives a Patna office address. The site's note explains this, but on the map the two markers overlap.
- **Not wrong:** the sampled paper MCSL-025-S4 (June 2010) is stored as broken and is really 404. Across the 20 stored-broken papers in sample 1b, 18 fail on IGNOU's side: either HTTP 404, or 200 with a 0-byte body for June 2026 "-EVB" files and Dec 2025 `viewFile/ldd/...` files. For 12 broken Dec 2019 papers I also tried the other `.pdf`/`.PDF` case; all were still 404.

---

## Detail per check

### 1. Question papers
- **Sample 1a:** 150 papers, 4 to 6 per session across all 33 sessions (June 2010 to June 2026), from webservices.ignou.ac.in and www.ignou.ac.in/viewFile.
  - Stored `verified` agrees with the live result for 150/150. 149 work and 1 is broken (MCSL-025-S4 June 2010, HTTP 404, stored "missing").
- **Sample 1b:** 20 random stored-broken papers. 0/20 recovered at the stored URL. 2/20 (MSE-002 Dec 2011, OXE-021&022 Dec 2015) are F1 cases and work once the URL is decoded. 15 further F1 URLs were tested: 15/15 work once decoded.
- **Sample 1c:** 30 papers taken from sample 1a. For each, the course page that lists the URL matches the code in the PDF file name (after zero-padding, for example MS-53 → MS-053) and shows the same session as the session folder in the URL.
  - One paper's session is not stated in its URL (MVP-009, `viewFile/ldd/downloads/`). Its session (Dec 2024) comes from IGNOU's listing and was not independently verified.
  - One paper has the wrong "Combined paper" label (F2).

### 2. eGyanKosh materials (school 17)
- **Sample 2a:** 60 random file URLs out of 1,562. 60/60 return 206 with `%PDF-`, matching the stored `ok:true`. The Content-Range size equals the stored size for 60/60.
- **Sample 2b:** 10 courses: BWEF-002, BEGAE-182, BHDLA-137, BGS-004, MWG-005, MWG-006, BGDG-172, BPCG-176, MGS-005 and MWG-001 (MWG-001 is mapped in both MAWGS and PGDWGS).
  - For each, I found the course collection from a live item's breadcrumb and walked its block sub-collections.
  - Item counts match for 10/10 (230 live items; 232 site rows, because 2 BHDLA-137 items have 2 files each). 0 items are missing from the site and 0 are extra.
  - My walker first under-counted BGDG-172 by 6. That was a parsing limit in my script: the live block collection 94489 lists "1 to 5 of 5" items, including the block PDF. It was not a site error.
  - Block lists match for 10/10, apart from the hyphen in F11.

### 3. Catalogue
- **Sample:** 23 programmes: PGCGPSOL, PGDDVS, BAPAH, BAUDH, MSCPH, MCOM, CFNOL, CPAKM, MSCIS, CIT, MBAOM, CTE, BAHIH, CLISOL, CFAID, BAGS, MADVSOY, MSCGI, CLIS, PGDIS, PHDCS, PHDRD and PHDHC.
- **Names:** 23/23 match. The site drops IGNOU's mode suffix ("(ODL)", "(Regular)", "(Online)"), which is fine.
- **Course codes:** 285/285 live entries are present, and nothing extra appears. IGNOU lists MMPC-001 twice on MBAOM, and the site collapses the duplicate. CLISOL lists no courses on IGNOU either.
- **Periods:** every entry is rendered consistently with IGNOU's text (see F10).
- **Titles and credits:** 24 of 285 entries (8.4%) differ. 8 are title wording (F5) and 20 are credits: blank on IGNOU but filled in on the site, or different from IGNOU (F4). Some entries differ in both.

### 4. Regional centres
- **Contact pages:** 54/54 fetched (all HTTP 200). Problems are listed in F7 and F8.
  - About 26 RCs had no discrepancy, among them Ahmedabad, Aizawl, Aligarh, Chandigarh, Cochin, Darbhanga, Delhi-1, Delhi-2, Delhi-3, Deoghar, Gangtok, Jammu, Kohima, Koraput, Madurai, Mumbai, Noida, Patna, Port Blair, Rajkot, Ranchi, Saharsa, Shillong, Shimla, Trivandrum, Vatakara and Vijayawada.
  - Dehradun's address is reworded from IGNOU's single line, but the content matches.
- **Geo:** 54/54 stored points are within 30 km of the locality or town named in the address (OSM Nominatim). The largest distances:
  - Ahmedabad is 3.0 km from Gota. Nominatim's "Chharodi" is a different Chharodi in Sanand taluka.
  - Jodhpur is 21 km from Nominatim's town point, but only 2.6 km from the coordinates printed on the RC page (26°27'21"N 73°06'06"E).
  - Darbhanga is 1.5 km from LNM University.
  - Dehradun is 11.3 km from the town centroid (Nanoorkhera is not in OSM).
  - Aizawl is 8.7 km from the town centroid (Selesih is not in OSM).
- **Programme lists:** see F6.

### 5. Site claims
Checked against the snapshot build. Each line gives the figure on the site and the independently recomputed figure.

- Catalogue courses: the site says 2,688. Recomputed: 2,688 distinct normalised codes. Correct.
- Courses with a working paper: the site says 2,085. The same figure is recomputed with the site's `parseCode`.
  - The snapshot also says "336 project, dissertation or practical courses have no paper by design ... 89% of 2,352". I checked the 336: they are courses with no paper whose title or type matches project, dissertation, practical, lab, internship, workshop, viva or training.
  - The 16 whose type says "Theory" are all project, dissertation or lab work by title (for example MZOL-001 "Lab Course I", MTHP-044 "Dissertation"). This is plausible, and I found no theory course wrongly excluded.
- Papers: the site says "67,614 of 68,931". There are 67,592 working out of 68,905 unique papers (F9).
- Study-material files: the site says 1,554 of 1,554 working. Recomputed: 1,554 files placed on course pages. The other 8 of materials_17.json's 1,562 files are programme-level and appear on programme pages. All 1,562 are stored as working, and 60/60 were re-verified.
- With working study material: the site says 66 (2%), with "eGyanKosh check still running for most schools". This is consistent: only school 17's data is in the build.
- Programmes 424, schools 21 and centres 54 all match the data.
- "Checks repeat every week": `.github/workflows/weekly-check.yml` has a Saturday 20:30 UTC cron. data/status.json does not exist yet, so no weekly run has happened.
- "Not working means IGNOU sent an empty file or an error" is false for the 141 links in F1 (see F3).

## Suggested fix order
1. **F1:** decode `&amp;` in paper URLs and codes, then re-check the 141 links. This fixes real working papers that are hidden today.
2. **F6:** make RC programme matching case-insensitive, use the code in the link text, and add an alias table.
3. **F4 and F5:** keep title and credits per programme entry.
4. **F7:** fix the RC contact extraction so missing emails and phones are captured.
5. **F2:** stop treating set and part markers as course codes.
6. **F3, F8, F9, F10 and F11:** wording, totals and labels.
