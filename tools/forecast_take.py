"""Replace Marcelo's forecast text on both home pages (English and Spanish).

Usage: python3 tools/forecast_take.py take.json
take.json: {"date": "2026-12-27", "until": "2027-01-03",
            "en": {"rgv": "...", "pr": "..."}, "es": {"rgv": "...", "pr": "..."}}
"date" is shown under the text; the text hides itself after "until".
"""
import datetime as dt
import html
import json
import pathlib
import re
import sys

SITE = pathlib.Path(__file__).resolve().parent.parent / "My website"
PAGES = {"en": SITE / "index.html", "es": SITE / "es" / "index.html"}
MONTHS = {
    "en": "January February March April May June July August September October November December".split(),
    "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(),
}


def byline(day, lang):
    month = MONTHS[lang][day.month - 1]
    return f"Marcelo, {month} {day.day}" if lang == "en" else f"Marcelo, {day.day} de {month}"


def main():
    take = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    day, until = dt.date.fromisoformat(take["date"]), dt.date.fromisoformat(take["until"])
    if not 0 < (until - day).days <= 8:
        sys.exit("'until' must be 1 to 8 days after 'date'")
    done = {}
    for lang, path in PAGES.items():
        with open(path, encoding="utf-8", newline="") as f:
            page = f.read()
        for region in ("rgv", "pr"):
            text = " ".join(take[lang][region].split())
            if not text:
                sys.exit(f"Missing text: {lang} {region}")
            pattern = re.compile(
                r'(<article class="fc-card" data-region="' + region + r'".*?<div class="fc-take" data-until=")[^"]*'
                r'(">\s*<p>)[^<]*(</p>\s*<p class="fc-by">)[^<]*(</p>)', re.S)
            page, count = pattern.subn(
                lambda m: m[1] + until.isoformat() + m[2] + html.escape(text, quote=False) + m[3] + byline(day, lang) + m[4], page)
            if count != 1:
                sys.exit(f"Forecast card not found: {lang} {region}")
        done[path] = page
    for path, page in done.items():
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(page)
    print("Updated", ", ".join(str(p.relative_to(SITE)) for p in done))


if __name__ == "__main__":
    main()
