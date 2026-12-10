# Adds PDF bookmarks (outline) for each guide chapter. Page order = section order in guide.html.
import sys, pypdf
src, dst = sys.argv[1], sys.argv[2]
titles = ["Cover", "Contents", "1. Start here", "2. The home screen", "3. The bench and your first move",
          "4. The apparatus shelf", "5. Bench controls", "6. The Record book", "7. Exam practice and the timer",
          "8. Submitting and the debrief", "9. Chemistry experiments (C1-C3)", "10. Physics experiments (P1-P13)",
          "11. Settings, discoveries and sound", "12. Tips and common mistakes", "13. Glossary"]
r = pypdf.PdfReader(src)
assert len(r.pages) == len(titles), (len(r.pages), len(titles))
w = pypdf.PdfWriter(clone_from=r)
for i, t in enumerate(titles):
    w.add_outline_item(t, i)
w.add_metadata({"/Title": "Virtual Lab User Guide", "/Author": "Virtual Lab", "/Subject": "How to use the Virtual Lab practical simulator"})
w.page_mode = "/UseOutlines"
with open(dst, "wb") as f: w.write(f)
print("outline items", len(titles))
