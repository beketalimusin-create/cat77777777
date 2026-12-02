"""Downloads self-hosted fonts (Google Fonts, OFL) and animation libraries into landing/src/vendor."""
import os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(ROOT, 'src', 'vendor')
os.makedirs(os.path.join(V, 'fonts'), exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


css = get('https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Onest:wght@400;500;700&display=swap').decode()
blocks = re.findall(r'/\*\s*([\w-]+)\s*\*/\s*(@font-face\s*\{[^}]*\})', css)
keep = {'cyrillic', 'cyrillic-ext', 'latin', 'latin-ext'}
out = []
for subset, block in blocks:
    if subset not in keep:
        continue
    fam = re.search(r"font-family:\s*'([^']+)'", block).group(1).replace(' ', '')
    w = re.search(r'font-weight:\s*(\d+)', block).group(1)
    url = re.search(r'url\((https://[^)]+)\)', block).group(1)
    name = f'{fam}-{w}-{subset}.woff2'
    path = os.path.join(V, 'fonts', name)
    if not os.path.exists(path):
        open(path, 'wb').write(get(url))
    out.append(block.replace(url, f'fonts/{name}'))
open(os.path.join(V, 'fonts.css'), 'w', encoding='utf8').write('\n'.join(out) + '\n')

for url, name in [('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js', 'gsap.min.js'),
                  ('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js', 'ScrollTrigger.min.js'),
                  ('https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js', 'lenis.min.js')]:
    open(os.path.join(V, name), 'wb').write(get(url))
for f in sorted(os.listdir(V)) + sorted('fonts/' + x for x in os.listdir(os.path.join(V, 'fonts'))):
    p = os.path.join(V, f)
    if os.path.isfile(p):
        print(f, os.path.getsize(p) // 1024, 'KB')
