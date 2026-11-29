"""Export the campus demo's self-contained HTML from its verified Vite build."""
import argparse
import base64
from html.parser import HTMLParser
import json
import mimetypes
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


class SingleDocument(HTMLParser):
    def __init__(self, root):
        super().__init__(convert_charrefs=False)
        self.root = root.resolve()
        self.parts = []
        self.assets = {}
        self.scripts = 0
        self.styles = 0
        self.inlined_script = False
        for path in sorted((self.root/'brand').rglob('*')) + sorted((self.root/'maps').rglob('*')):
            if path.is_file():
                route = '/' + path.relative_to(self.root).as_posix()
                self.assets[route] = self.encode(path)
        for required in ['/brand/ruc-emblem.svg','/maps/tongzhou.jpg','/maps/zhongguancun.jpg']:
            if required not in self.assets:
                raise ValueError('Missing offline asset '+required)

    def resolve(self, value, base=None):
        parsed = urlsplit(value)
        if parsed.scheme or parsed.netloc:
            raise ValueError('External runtime dependency '+value)
        path = unquote(parsed.path)
        p = ((self.root/path.lstrip('/')) if path.startswith('/') else ((base or self.root)/path)).resolve()
        p.relative_to(self.root)
        if not p.is_file():
            raise ValueError('Missing runtime dependency '+value)
        return p

    @staticmethod
    def encode(path):
        mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode('ascii')

    def style(self, path):
        def url(match):
            original=match[2]
            if original.startswith(('data:','#','blob:')): return match[0]
            return 'url("'+self.encode(self.resolve(original,path.parent))+'")'
        css=re.sub(r'url\(\s*(["\']?)([^)\'"]+)\1\s*\)',url,path.read_text(encoding='utf8'))
        if '</style' in css.lower(): raise ValueError('Unexpected style delimiter')
        return css

    def handle_decl(self,d): self.parts.append('<!'+d+'>')
    def handle_charref(self,d): self.parts.append('&#'+d+';')
    def handle_entityref(self,d): self.parts.append('&'+d+';')
    def handle_comment(self,d): self.parts.append('<!--'+d+'-->')
    def handle_data(self,d):
        if not self.inlined_script:self.parts.append(d)

    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='script' and a.get('src'):
            path=self.resolve(a['src'])
            script=path.read_text(encoding='utf8')
            # The offline build intentionally has one module and no async-loaded chunks.
            if re.search(r'''(?:import\(|from\s+|import\s*)["'](?:/assets|\.{1,2}/)[^"']+\.js''',script):
                raise ValueError('Split JS bundle cannot be exported in one file.')
            if '</script' in script.lower():script=re.sub(r'</script',r'<\\/script',script,flags=re.I)
            self.parts.append('<script type="module">'+script+'</script>')
            self.scripts+=1; self.inlined_script=True
        elif tag=='link' and a.get('rel')=='stylesheet':
            self.parts.append('<style>'+self.style(self.resolve(a['href']))+'</style>')
            self.styles+=1
        elif tag=='link' and a.get('rel') in ('preload','modulepreload'):
            return
        else:
            self.parts.append(self.get_starttag_text())
            if tag=='head':
                self.parts.append('<script>globalThis.__CAMPUS_LIVE__=false;globalThis.__CAMPUS_ASSETS__='+json.dumps(self.assets,separators=(',',':'))+';</script>')

    def handle_endtag(self,tag):
        if tag=='script' and self.inlined_script:
            self.inlined_script=False
        else:self.parts.append('</'+tag+'>')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    doc=SingleDocument(args.dist)
    doc.feed((args.dist/'index.html').read_text(encoding='utf8'))
    doc.close()
    if doc.scripts!=1 or not doc.styles:
        raise ValueError(f'Expected one Vite JS entry and CSS, found {doc.scripts} modules, {doc.styles} stylesheets')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(''.join(doc.parts),encoding='utf8')
    print(f'Embedded {len(doc.assets)} images, {doc.scripts} JS, {doc.styles} CSS. {args.output.stat().st_size:,} bytes.')

if __name__=='__main__':main()
