#!/usr/bin/env python3
"""Détecte les pièces du modèle 3D qui se chevauchent.
Usage : python3 tools/check-collisions.py [site/data/redhat-fedora/model]
Les step_plate sont ignorées (leur forme en marche d'escalier n'est pas modélisée case par case)."""
import json,sys,os
M=(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site','data','redhat-fedora','model'))+'/'
FILES=json.load(open(M+'index.json'))['files']
H={'brick':3,'plate':1,'tile':1,'corner_brick':3,'corner_plate':1,'round_brick':3,'round_plate':1,'round_plate_hole':1,'jumper':1,'inv_slope':3,'slope':3,'step_plate':2}
def cells(p):
    k,s=p['part'].split(' ')
    if k=='axle': return []
    d=s.split('x'); a,b=int(d[0]),int(d[1]); h=H.get(k,3)*(int(d[2]) if len(d)>2 else 1)
    if k.startswith('corner'): cs=[(0,0),(1,0),(0,1)]
    elif k.startswith('round'): cs=[(i,j) for i in range(a) for j in range(a)]
    else: cs=[(i,j) for i in range(a) for j in range(b)]
    for _ in range(p.get('rot',0)//90): cs=[(-j,i) for i,j in cs]
    mx=min(c[0] for c in cs); mz=min(c[1] for c in cs)
    x,y,z=p['pos']
    return [(x+i-mx,y+t,z+j-mz) for i,j in cs for t in range(h)]
occ={}; col=[]
for f in FILES:
    d=json.load(open(M+f)); sub=d.get('submodel','')  # chaque sous-modèle a son propre repère
    for p in d.get('parts',[]):
        if p['part'].startswith('step_plate'): continue
        for c in cells(p):
            c=(sub,)+c
            if c in occ: col.append((occ[c],(f,p['step'],p['part'],tuple(p['pos'])),c))
            else: occ[c]=(f,p['step'],p['part'],tuple(p['pos']))
seen=set()
for a,b,c in col:
    k=(a,b)
    if k in seen: continue
    seen.add(k); print(a,'<->',b)
print(len(seen),'paires en collision')
