from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1]/"public"
class Page(HTMLParser):
    def __init__(self): super().__init__(); self.tags=[]; self.links=[]; self.languages=set()
    def handle_starttag(self, tag, attrs):
        self.tags.append(tag); attrs=dict(attrs)
        if "lang" in attrs: self.languages.add(attrs["lang"])
        self.links.extend(attrs[k] for k in ("href","src") if k in attrs)
        if tag=="img": assert "alt" in attrs
page=Page(); html=(root/"index.html").read_text(encoding="utf-8"); page.feed(html)
assert {"en","ja","zh","ko"}<=page.languages
assert page.tags.count("h1")==1 and "table" in page.tags and "caption" in page.tags
assert "SYNTHETIC DEMO" in html and "not official Japanese statistics" in html and "No government affiliation" in html
for link in page.links:
    p=urlsplit(link)
    if not p.scheme and not p.netloc and p.path: assert (root/p.path).is_file(), link
assert "<svg" in (root/"logo.svg").read_text()
print("Static synthetic-only dashboard checks passed.")
