"""Réduit le paquet npm @echogarden/espeak-ng-emscripten 0.3.5 au français et à l'anglais.

Usage : python reduire.py <dossier du paquet> <dossier de sortie>
"""
import re,sys,pathlib
src,dst=map(pathlib.Path,sys.argv[1:3])
js=(src/'espeak-ng.js').read_text(encoding='utf8'); data=(src/'espeak-ng.data').read_bytes()
entries=re.findall(r'\{filename:"([^"]+)",start:(\d+),end:(\d+)(?:,audio:\d+)?\}',js)
print(len(entries),'fichiers')
D='/usr/share/espeak-ng-data/'
keep=lambda n:n[len(D):] in {'fr_dict','en_dict','phontab','phondata','phonindex','intonations','lang/roa/fr','lang/gmw/en','lang/gmw/en-US'}
out=bytearray();files=[]
for n,a,b in entries:
    if keep(n):
        s=len(out);out+=data[int(a):int(b)];files.append(f'{{filename:"{n}",start:{s},end:{len(out)}}}');print(n,int(b)-int(a))
m=re.search(r'loadPackage\(\{files:\[.*?\],remote_package_size:(\d+)\}\)',js); print(bool(m),m and m.group(1))
new=js[:m.start()]+'loadPackage({files:['+','.join(files)+f'],remote_package_size:{len(out)}}})'+js[m.end():]
dst.mkdir(parents=True,exist_ok=True)
(dst/'espeak-ng.js').write_text(new,encoding='utf8',newline='\n');(dst/'espeak-ng.data').write_bytes(out);print(len(new),len(out))
