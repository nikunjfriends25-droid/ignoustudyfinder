# Table rows of IGNOU's overseas study centre PDF, as JSON on stdout: [[S.No, "IDxxxx, place", details, programmes, remarks], ...]
# A row whose first cell is empty continues the previous centre on the next page.
import pdfplumber, json, sys
out = []
with pdfplumber.open(sys.argv[1]) as pdf:
    for pg in pdf.pages:
        for t in pg.extract_tables():
            for r in t:
                r = [(c or '').strip() for c in r]
                if r[0].startswith('S.No') or len(r) < 4: continue
                if not r[0] and out: out[-1] = [a + ('\n' + b if b else '') for a, b in zip(out[-1], r)]
                else: out.append(r)
json.dump(out, sys.stdout, ensure_ascii=False)
