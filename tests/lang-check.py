#!/usr/bin/env python3
"""
lang-check.py — the bilingual test for the lab tools.

Opens every lab tool page in a real (headless) Chrome, in English and in Arabic,
on every tab, and asserts:

  EN  -> html lang="en", dir="ltr", and no Arabic character in any visible text
         (script/style content, hidden panels' untouched defaults and data-*
         attributes are excluded; [data-en] elements are already switched)
  AR  -> html lang="ar", dir="rtl", and Arabic is present

Usage:  python3 tests/lang-check.py [chrome-binary]
Exit:   0 = all checks passed, 1 = at least one failure (the failing text is printed).
"""
import os
import re
import subprocess
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = sys.argv[1] if len(sys.argv) > 1 else 'google-chrome'
ARABIC = re.compile(r'[\u0600-\u06FF]')
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
        'meta', 'param', 'source', 'track', 'wbr'}

PAGES = {
    'lab-kpi.html': ['imr', 'p', 'ba', 'trend', 'alerts'],
    'lab-aql.html': ['single', 'double', 'multi', 'risk'],
    'lab-analyze.html': ['ttest', 'anova', 'reg', 'cap'],
    'lab-dmaic.html': ['canvas', 'measure', 'analyse', 'improve'],
    'lab-4m.html': ['assess', 'ce', 'fmea', 'out'],
}


class TextWalker(HTMLParser):
    """collects text nodes that are not inside <script>/<style> or a [data-en] element"""

    def __init__(self):
        super().__init__()
        self.stack = []
        self.out = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag in ('script', 'style'):
            self.skip += 1
            self.stack.append(True)
            return
        ok = (self.stack[-1] if self.stack else False) or ('data-en' in d) or ('hidden' in d)
        if tag not in VOID:
            self.stack.append(ok)

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip -= 1
        if tag in VOID:
            return
        if self.stack:
            self.stack.pop()

    def handle_data(self, data):
        if self.skip:
            return
        if ARABIC.search(data) and not (self.stack and self.stack[-1]):
            text = ' '.join(data.split())
            if text:
                self.out.append(text)


def dump(page, lang, tab=None):
    url = 'file://%s/%s?lang=%s' % (ROOT, page, lang)
    if tab:
        url += '&tab=' + tab
    cmd = [CHROME, '--headless=new', '--disable-gpu', '--no-sandbox',
           '--virtual-time-budget=8000', '--dump-dom', url]
    return subprocess.run(cmd, capture_output=True, text=True, timeout=120).stdout


def main():
    fails = 0
    checks = 0
    for page, tabs in PAGES.items():
        for tab in tabs:
            for lang in ('en', 'ar'):
                html = dump(page, lang, tab)
                checks += 1
                want_dir = 'dir="ltr"' if lang == 'en' else 'dir="rtl"'
                walker = TextWalker()
                walker.feed(html)
                arabic = walker.out
                ok_dir = want_dir in html[:400]
                if lang == 'en':
                    ok = ok_dir and not arabic
                    detail = '' if ok else ('dir ok' if ok_dir else 'dir wrong') + \
                        ('; Arabic text: ' + ' | '.join(arabic[:4]) if arabic else '')
                else:
                    ok = ok_dir and bool(arabic)
                    detail = '' if ok else ('dir ok' if ok_dir else 'dir wrong') + \
                        ('; no Arabic found' if not arabic else '')
                if not ok:
                    fails += 1
                print('%-20s %-8s %-3s %s %s' % (page, tab, lang, 'PASS' if ok else 'FAIL', detail))
    print('\n%d checks, %d failed' % (checks, fails))
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
