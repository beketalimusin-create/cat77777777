import sys, numpy as np
from PIL import Image
d='layers/'
L=lambda n: Image.open(d+n+'.png').convert('RGBA')
c=L('bg')
for n in ['glow','tail','body','earL','earR','head','socket']: c.alpha_composite(L(n))
iris=L('iris'); m=np.array(L('eyemask'))[...,3]/255.
a=np.array(iris).astype(float); a[...,3]*=m; c.alpha_composite(Image.fromarray(a.astype(np.uint8)))
if len(sys.argv)>2 and sys.argv[2]=='blink': c.alpha_composite(L('lids'))
for n in ['glasses','desk','pawL','pawR','steam']: c.alpha_composite(L(n))
c.convert('RGB').save(sys.argv[1])
