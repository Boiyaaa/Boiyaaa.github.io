"""Run python scripts/build_zh.py after editing index.html. No server or packages needed."""

from html import escape
from html.parser import HTMLParser
from pathlib import Path


class ChinesePage(HTMLParser):
    """Render the same data-zh fragments and metadata used by the language picker."""

    def __init__(self, source):
        super().__init__()
        self.source = source
        self.edits = []
        self.offsets = [0]
        for line in source.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        raw = self.get_starttag_text()
        line, column = self.getpos()
        start = self.offsets[line - 1] + column
        end = start + len(raw)
        if 'data-zh' in attrs:
            self.edits.append((end, self.source.index(f'</{tag}>', end), attrs['data-zh']))
        if 'data-alternate' in attrs:
            key = 'href' if tag == 'link' else 'content'
            attrs[key], attrs['data-alternate'] = attrs['data-alternate'], attrs[key]
            fields = ' '.join(f'{k}="{escape(v)}"' for k, v in attrs.items())
            self.edits.append((start, end, f'<{tag} {fields}>'))

    def render(self):
        page = self.source
        for start, end, replacement in reversed(self.edits):
            page = page[:start] + replacement + page[end:]
        page = page.replace('<html lang="en"', '<html lang="zh-CN"', 1)
        return '<!-- Generated from index.html by scripts/build_zh.py -->\n' + page


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    source = (root / 'index.html').read_text(encoding='utf-8')
    (root / 'zh.html').write_bytes(ChinesePage(source).render().encode('utf-8'))
