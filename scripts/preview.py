import json, sys, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as PP
P=json.load(open('data/provinces.json')); O=json.load(open('data/ocean.json')); C=json.load(open('data/cities.json'))
T=P['meta']['terrains']
fig,ax=plt.subplots(figsize=(24,9.5),dpi=80)
ax.set_facecolor('#07131f')
for z in O['zones']:
    for poly in z['p']:
        ax.add_patch(PP(poly[0],closed=True,fc=T[z['t']]['color'],ec='#2a6a90',lw=0.3))
for p in P['provinces']:
    for poly in p['p']:
        ax.add_patch(PP(poly[0],closed=True,fc=T[p['t']]['color'],ec='#101820',lw=0.3))
for l in O['lakes']:
    ax.add_patch(PP(l[0],closed=True,fc='#1a4f73',ec='none'))
for c in C['cities']:
    ax.plot(c['x'],c['y'],'o',ms=3 if c['cap'] else 2,color='yellow' if c['cap'] else 'white')
ax.set_xlim(0,3600); ax.set_ylim(1420,0); ax.set_aspect('equal')
plt.savefig(sys.argv[1] if len(sys.argv)>1 else 'preview.png',bbox_inches='tight')
