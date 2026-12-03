"""Read an IGNOU date-sheet PDF's table cells (pdfplumber uses the ruled lines IGNOU draws), so each course code is tied
to the date row it actually sits in. Prints JSON: {"YYYY-MM-DD": {"M": [codes], "E": [codes]}}.
Term-end sheets: rows are [date & day | morning | evening]. Practical sheets: "Date & Day: dd.mm.yyyy" headings above
tables whose rows hold course codes and Morning/Afternoon.
    python scripts/datesheet_cells.py <file.pdf>
"""
import json, re, sys
import pdfplumber

DATE = re.compile(r'(\d{2})\.(\d{2})\.(20\d\d)')
CODE = re.compile(r'\b([A-Z]{2,7})[\s-]?0*(\d{1,4})([A-Z]?)\b')
SKIP = {'DAY', 'DATE', 'TO', 'AM', 'PM', 'PAGE', 'BATCH'}

def iso(s):
    m = DATE.search(s or '')
    return f'{m[3]}-{m[2]}-{m[1]}' if m else None

def codes(cell):
    return [f'{p}-{int(n):03d}{s}' for p, n, s in CODE.findall((cell or '').replace('\n', ' ')) if p not in SKIP]

out = {}
def add(d, ses, cs):
    slot = out.setdefault(d, {'M': [], 'E': [], '': []})[ses]
    for c in cs:
        if c not in slot:
            slot.append(c)

with pdfplumber.open(sys.argv[1]) as pdf:
    practical = any('date & day' in (pg.extract_text() or '').lower() for pg in pdf.pages[:2])
    cur = None
    for pg in pdf.pages:
        if practical:
            # walk text and tables in reading order: a "Date & Day:" line sets the date for the tables below it
            text = pg.extract_text() or ''
            heads = [iso(re.sub(r'Dated\s*:?\s*[\d.]+', '', l)) for l in text.split('\n') if 'date & day' in l.lower()]
            tables = pg.find_tables()
            words_y = [(w['top'], w['text']) for w in pg.extract_words()]
            head_tops = [w[0] for w in words_y if w[1].lower() == 'date']
            for t in tables:
                above = [i for i, y in enumerate(head_tops) if y < t.bbox[1]]
                if above and above[-1] < len(heads) and heads[above[-1]]:
                    cur = heads[above[-1]]
                if not cur:
                    continue
                for row in t.extract():
                    line = ' '.join(c or '' for c in row)
                    ses = ''  # practical batches often run in both sessions; the sheet itself gives each batch's time
                    add(cur, ses, codes(' '.join((c or '') for c in row[1:3])))
        else:
            for t in pg.extract_tables():
                for row in t:
                    if not row or not iso(row[0]):
                        continue
                    d = iso(row[0])
                    if len(row) >= 3:
                        add(d, 'M', codes(row[1])); add(d, 'E', codes(row[2]))
                    else:
                        add(d, '', codes(' '.join(c or '' for c in row[1:])))
print(json.dumps(out))
