import base64, io, os
from PIL import Image
names=['bg','glow','tail','body','earL','earR','head','socket','iris','eyemask','lids','glasses','desk','pawL','pawR','steam']
from PIL import ImageFilter, ImageChops
import numpy as np
head=np.array(Image.open('layers/head.png')).astype(float)
em=Image.open('layers/eyemask.png').split()[3].filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(1.5))
lid=head.copy(); lid[...,3]=np.array(em).astype(float)*(head[...,3]/255.)
lidimg=Image.fromarray(lid.astype(np.uint8),'RGBA'); lidimg.alpha_composite(Image.open('layers/lids.png')); lidimg.save('layers/lidsfull.png')
src={}
tot=0
for n in names:
    im=Image.open(f'layers/{"lidsfull" if n=="lids" else n}.png')
    b=io.BytesIO()
    if n=='bg': im.convert('RGB').save(b,'WEBP',quality=88)
    else: im.save(b,'WEBP',quality=90,method=6)
    tot+=b.tell()
    src[n]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
print('total KB',tot//1024)
def o(x,y): return f'{x/12:.2f}% {y/9:.2f}%'
html=f'''<!doctype html><html><head><meta charset="utf-8"><title>Maya rig</title>
<style>
html,body{{margin:0;background:#07080d;color:#cfd6e4;font:14px 'Segoe UI',sans-serif}}
.wrap{{display:flex;flex-direction:column;align-items:center;gap:14px;padding:16px}}
.stage{{position:relative;width:min(1100px,96vw);aspect-ratio:4/3;overflow:hidden;border-radius:14px}}
.stage img,.stage .g{{position:absolute;inset:0;width:100%;height:100%}}
.bar{{display:flex;gap:8px}}
.bar button{{background:#1b2133;color:#cfd6e4;border:1px solid #2c3550;border-radius:8px;padding:7px 14px;cursor:pointer;font:inherit}}
.bar button.on{{background:#ff7a59;color:#1a0f0a;border-color:#ff7a59;font-weight:700}}
.eyes{{-webkit-mask:url({src['eyemask']}) center/100% 100%;mask:url({src['eyemask']}) center/100% 100%}}
/* pivots */
.body{{transform-origin:{o(525,660)}}} .head{{transform-origin:{o(525,440)}}}
.earL{{transform-origin:{o(445,200)}}} .earR{{transform-origin:{o(605,200)}}}
.tail{{transform-origin:{o(684,650)}}} .pawL{{transform-origin:{o(440,520)}}} .pawR{{transform-origin:{o(610,520)}}}
/* always */
.body{{animation:breathe 3.6s ease-in-out infinite}}
@keyframes breathe{{50%{{transform:scale(1.006,1.012)}}}}
.glow{{animation:glow 3.2s ease-in-out infinite}} @keyframes glow{{50%{{opacity:.75}}}}
.lids{{opacity:0;animation:blink 4.8s infinite}}
@keyframes blink{{0%,91%,97%,100%{{opacity:0}}93%,95%{{opacity:1}}}}
.earR{{animation:twitch 6.2s infinite}} .earL{{animation:twitchL 8.4s 1.5s infinite}}
@keyframes twitch{{0%,86%,100%{{transform:none}}88%{{transform:rotate(9deg)}}90%{{transform:rotate(-3deg)}}92%{{transform:none}}}}
@keyframes twitchL{{0%,86%,100%{{transform:none}}88%{{transform:rotate(-9deg)}}90%{{transform:rotate(3deg)}}92%{{transform:none}}}}
.tail{{animation:tail 3.8s ease-in-out infinite}} @keyframes tail{{0%,100%{{transform:rotate(-3deg)}}50%{{transform:rotate(6deg)}}}}
.steam{{animation:steam 3.4s ease-in-out infinite}} @keyframes steam{{0%{{opacity:0;transform:translateY(1.5%)}}35%{{opacity:.9}}100%{{opacity:0;transform:translateY(-3%)}}}}
.iris{{transition:transform .4s}}
.ph{{position:absolute;left:{812/12:.2f}%;top:{512/9:.2f}%;width:.25%;height:{86/9:.2f}%;background:#ff7a59;box-shadow:0 0 6px #ff7a59;animation:play 6s linear infinite}}
@keyframes play{{from{{transform:translateX(0)}}to{{transform:translateX(1400%)}}}}
.badge{{position:absolute;left:62%;top:9%;width:6%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font:700 28px sans-serif;opacity:0;transform:scale(.4);transition:.4s cubic-bezier(.3,1.6,.5,1)}}
/* working */
.working .head{{animation:hw 7s ease-in-out infinite}}
@keyframes hw{{0%,36%,100%{{transform:none}}42%,62%{{transform:translate(.6%,.2%) rotate(4deg)}}68%{{transform:none}}82%{{transform:rotate(-1.2deg)}}}}
.working .iris{{animation:lw 7s ease-in-out infinite}}
@keyframes lw{{0%,36%,100%{{transform:translate(0,.5%)}}42%,62%{{transform:translate(.9%,0)}}68%{{transform:translate(0,.5%)}}}}
.working .pawL{{animation:ta 1.8s infinite}} .working .pawR{{animation:tb 1.8s infinite}}
@keyframes ta{{0%,8%,16%,24%,52%,60%,100%{{transform:none}}4%,12%,20%,56%{{transform:translateY(-1.1%) rotate(-1.5deg)}}}}
@keyframes tb{{0%,30%,38%,46%,70%,78%,86%,100%{{transform:none}}34%,42%,74%,82%{{transform:translateY(-1.1%) rotate(1.5deg)}}}}
.working .tail{{animation-duration:2.4s}}
/* idle */
.idle .head{{animation:hi 9s ease-in-out infinite}}
@keyframes hi{{0%,18%,100%{{transform:none}}26%,40%{{transform:translateX(-.5%) rotate(-5deg)}}50%,62%{{transform:translateX(.5%) rotate(4deg)}}72%{{transform:none}}}}
.idle .iris{{animation:li 9s ease-in-out infinite}}
@keyframes li{{0%,18%,100%{{transform:none}}26%,40%{{transform:translateX(-1%)}}50%,62%{{transform:translateX(1%)}}72%{{transform:none}}}}
.idle .ph{{animation-play-state:paused}}
/* done */
.done .head{{animation:hd 1.8s ease-in-out infinite}} @keyframes hd{{0%,100%{{transform:rotate(-6deg)}}50%{{transform:rotate(-8deg) translateY(-.6%)}}}}
.done .lids{{animation:none;opacity:1}} .done .ph{{animation-play-state:paused}}
.done .ok{{opacity:1;transform:scale(1)}}
/* error */
.error .earL{{animation:none;transform:rotate(-26deg) translateY(3%)}} .error .earR{{animation:none;transform:rotate(26deg) translateY(3%)}}
.error .bad{{opacity:1;transform:scale(1)}} .error .tail{{animation:tail .5s ease-in-out infinite}} .error .ph{{animation-play-state:paused}}
</style></head><body><div class="wrap">
<div class="stage working" id="s">
 <img src="{src['bg']}"><img class="glow" src="{src['glow']}"><div class="ph"></div>
 <img class="tail" src="{src['tail']}">
 <div class="g body"><img src="{src['body']}"></div>
 <div class="g head">
  <img class="earL" src="{src['earL']}"><img class="earR" src="{src['earR']}">
  <img src="{src['head']}"><img src="{src['socket']}">
  <div class="g eyes"><img class="iris" src="{src['iris']}"></div>
  <img class="lids" src="{src['lids']}"><img src="{src['glasses']}">
 </div>
 <img src="{src['desk']}">
 <img class="pawL" src="{src['pawL']}"><img class="pawR" src="{src['pawR']}">
 <img class="steam" src="{src['steam']}">
 <div class="badge ok" style="background:#3fbf7f;color:#0c2a1b">&#10003;</div>
 <div class="badge bad" style="background:#ff5d5d;color:#2a0c0c">!</div>
</div>
<div class="bar"><button data-s="idle">Ждёт</button><button data-s="working" class="on">Работает</button><button data-s="done">Готово</button><button data-s="error">Ошибка</button></div>
</div><script>
const s=document.getElementById('s');
document.querySelectorAll('.bar button').forEach(b=>b.onclick=()=>{{s.className='stage '+b.dataset.s;document.querySelectorAll('.bar button').forEach(x=>x.classList.toggle('on',x===b))}});
const q=new URLSearchParams(location.search).get('s');if(q)document.querySelector('[data-s='+q+']').click();
</script></body></html>'''
open('maya_rig.html','w',encoding='utf-8').write(html)
print(os.path.getsize('maya_rig.html')//1024,'KB')
