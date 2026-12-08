#!/bin/bash
# Contrôle de syntaxe JS de index.html / beta.html après chaque modification (≈1 s).
# Lit l'événement du hook sur stdin ; ne fait rien si le fichier touché n'est pas une page de l'app.
f=$(cat | python3 -c 'import sys,json
try:
    d=json.load(sys.stdin);print((d.get("tool_input") or {}).get("file_path",""))
except Exception:
    print("")')
case "$f" in *index.html|*beta.html) ;; *) exit 0;; esac
[ -f "$f" ] || exit 0
python3 - "$f" <<'PY'
import re,subprocess,sys,tempfile,os
src=open(sys.argv[1],encoding='utf-8').read()
bad=[]
for i,m in enumerate(re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>',src,re.S)):
    code=m.group(1)
    if not code.strip(): continue
    with tempfile.NamedTemporaryFile('w',suffix='.js',delete=False,encoding='utf-8') as t: t.write(code);n=t.name
    r=subprocess.run(['node','--check',n],capture_output=True,text=True);os.unlink(n)
    if r.returncode:
        L=r.stderr.strip().splitlines();ln=re.search(r':(\d+)$',L[0]) if L else None
        msg=next((x for x in L if 'Error' in x),'erreur');off=code[:m.start(1)] if False else ''
        bad.append((i+1,[msg+(' (ligne '+ln.group(1)+' du bloc)' if ln else '')]))
if bad:
    for i,e in bad: print(f"Erreur de syntaxe JS dans {os.path.basename(sys.argv[1])} (bloc <script> n°{i}) : "+" | ".join(e),file=sys.stderr)
    sys.exit(2)
PY
