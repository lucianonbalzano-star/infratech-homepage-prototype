# Builds ../index.html from index.src.html, inlining <!--INLINE:path--> SVGs.
import re, pathlib
here = pathlib.Path(__file__).resolve().parent
root = here.parent
src = (here / 'index.src.html').read_text()
def inline(m):
    svg = (root / m.group(1)).read_text()
    svg = re.sub(r'<\?xml[^>]*>', '', svg)
    if 'wordmark' in m.group(1):
        svg = svg.replace('fill="#161513"', 'fill="currentColor"')
        svg = re.sub(r'style="[^"]*"', '', svg, count=1)
        svg = svg.replace('<svg ', '<svg aria-hidden="true" ', 1)
    return svg.strip()
out = re.sub(r'<!--INLINE:([^>]+?)-->', inline, src)
(root / 'index.html').write_text(out)
print('index.html', len(out))
