"""Cuts the 3D pictures into what the app loads. See scene.py. style.css has their places."""
import sys,os,numpy as np
from PIL import Image
IN=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2].rstrip('/')+'/' if len(sys.argv)>2 else os.path.dirname(os.path.abspath(__file__))+'/../'
load=lambda n:Image.open(IN+n+'.png').convert('RGB')
save=lambda im,n,**k:im.save(OUT+n+'.webp',method=6,**k)
# The case at rest, cut at its edge.
for f,n in(('chrono','chronograph'),('train','training')):save(load(f+'-up').crop((48,53,1152,1947)),n,quality=88)
# A key's three depths, one below the other.
for n in('reset','recall','split','start','previousExercise','nextExercise','restReset','dayMinus','dayPlus','restMinus','restPlus'):
    ims=[load(f'{n}-{i}') for i in(1,2,3)];w,h=ims[0].size;s=Image.new('RGB',(w,h*3))
    for i,im in enumerate(ims):s.paste(im,(0,h*i))
    save(s,n,quality=88)
# The window: as clear as the light that gets through, with the shine as its colour.
a,b=(np.asarray(load(n)).astype(float) for n in('lcd1','lcd0'));d=a-b;h,w=d.shape[:2]
top=np.percentile(d[h//4:-h//8,w//8:-w//8].reshape(-1,3),97,axis=0)
A=np.clip(np.maximum(1-np.clip((d/top).mean(2),0,1),b.max(2)/255),1e-4,1);C=np.clip(b/A[...,None],0,255)
save(Image.fromarray(np.dstack([C,A*255]).round().astype('uint8'),'RGBA'),'window',quality=92,alpha_quality=100)
