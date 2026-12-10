# Adds clickable internal (GoTo) links that Chrome's PDF export dropped: TOC lines, "Back to contents", chapter cross-links.
import sys, pymupdf
src, dst = sys.argv[1], sys.argv[2]
doc = pymupdf.open(src)
CONTENTS, START = 1, 2           # 0-based page indexes
CHAPTERS = {  # TOC text -> 0-based page index
    "1. Start here": 2, "2. The home screen": 3, "3. The bench and your first move": 4, "4. The apparatus shelf": 5,
    "5. Bench controls (hands-on)": 6, "6. The Record book": 7, "7. Exam practice and the 2-hour timer": 8,
    "8. Submitting and the debrief": 9, "9. Chemistry experiments (C1–C3)": 10, "10. Physics experiments (P1–P13)": 11,
}
def link(page, text, target, occurrence=0):
    rects = page.search_for(text)
    if not rects: print("MISSING", page.number + 1, repr(text)); return 0
    for r in rects[: (len(rects) if occurrence == 'all' else occurrence + 1)][-1 if occurrence != 'all' else 0:] if occurrence != 'all' else rects:
        page.insert_link({"kind": pymupdf.LINK_GOTO, "page": target, "from": r})
    return 1
n = 0
for i, page in enumerate(doc):
    if i not in (0, 1, 2) and i != 15 or True:
        for r in page.search_for("Back to contents"):
            if i != CONTENTS: page.insert_link({"kind": pymupdf.LINK_GOTO, "page": CONTENTS, "from": r}); n += 1
for title, tgt in CHAPTERS.items():
    for r in doc[CONTENTS].search_for(title):
        doc[CONTENTS].insert_link({"kind": pymupdf.LINK_GOTO, "page": tgt, "from": r}); n += 1
# Cross-links from the start page and cover
for r in doc[0].search_for("Start here"): doc[0].insert_link({"kind": pymupdf.LINK_GOTO, "page": START, "from": r}); n += 1
for r in doc[0].search_for("Contents"): doc[0].insert_link({"kind": pymupdf.LINK_GOTO, "page": CONTENTS, "from": r}); n += 1
for r in doc[START].search_for("See chemistry"): doc[START].insert_link({"kind": pymupdf.LINK_GOTO, "page": 10, "from": r}); n += 1
for r in doc[START].search_for("See physics"): doc[START].insert_link({"kind": pymupdf.LINK_GOTO, "page": 11, "from": r}); n += 1
for r in doc[START].search_for("See exams"): doc[START].insert_link({"kind": pymupdf.LINK_GOTO, "page": 8, "from": r}); n += 1
doc.save(dst, garbage=3, deflate=True)
print("internal links added", n)
