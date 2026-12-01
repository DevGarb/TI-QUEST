import re, pathlib
d = pathlib.Path('jogo'); h = (d/'index.html').read_text()
h = re.sub(r'<script type="module" crossorigin src="([^"]+)"></script>', lambda m: '<script type="module">' + (d/m.group(1).lstrip('./')).read_text().replace('</script', '<\\/script') + '</script>', h)
h = re.sub(r'<link rel="stylesheet" crossorigin href="([^"]+)">', lambda m: '<style>' + (d/m.group(1).lstrip('./')).read_text() + '</style>', h)
h = re.sub(r'<title>.*?</title>', '<title>TI Quest Teste</title>', h)
(d/'ti-quest.html').write_text(h); print(len(h)//1024, 'KB', 'jersey/woff2 inline:', 'font/woff2;base64' in h)
