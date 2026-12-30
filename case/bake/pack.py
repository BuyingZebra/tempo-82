"""Cuts the 3D pictures into what the app loads. See scene.py. style.css has their places."""
import sys,os,numpy as np
from PIL import Image
IN=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2].rstrip('/')+'/' if len(sys.argv)>2 else os.path.dirname(os.path.abspath(__file__))+'/../'
load=lambda n:Image.open(IN+n+'.png').convert('RGB')
save=lambda im,n,**k:im.save(OUT+n+'.webp',method=6,**k)
# All places are in pixels of these pictures from the corner of the case. One is .0085rem.
at=lambda im,x,y,w,h:im.crop((48+x,53+y,48+x+w,53+y+h));W,H=1104,1894
px=lambda im:np.asarray(at(im,0,0,W,H)).astype(float)
clear=lambda rgb,a:Image.fromarray(np.dstack([rgb,a*255]).round().clip(0,255).astype('uint8'),'RGBA')
empty,chrono,train,bare=(px(load(n)) for n in('case','chrono-up','train-up','train-screen'))
save(at(load('case'),0,0,W,H),'case',quality=88)
# The print on the case: wherever the finished case differs from the empty one above the screen.
A=np.clip((abs(chrono-empty).max(2)-4)/8,0,1);A[194:]=A[:42]=0;A[:,:42]=A[:,1062:]=0
ys,xs=np.where(A>.5);x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1
save(clear(chrono,A).crop((x0,y0,x1,y1)),'header',quality=92,alpha_quality=100)
chrono,train=(np.where(A[...,None]>0,empty,im) for im in(chrono,train))
print('.instrument>header: left %.4frem top %.4frem width %.4frem height %.4frem'%tuple(v*.0085 for v in(x0,y0,x1-x0,y1-y0)))
# Every part is cut out with the edge of its opening. Around that it is clear, but for its shadow and the light it
# throws on what lies behind it: black or white, just as strong as the finished picture differs from the empty one.
yy,xx=np.mgrid[:H,:W]+.5
def away(x,y,w,h,r):   # how far each pixel is from a box with round corners
    qx,qy=abs(xx-x-w/2)-w/2+r,abs(yy-y-h/2)-h/2+r;return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def cut(whole,behind,parts,edge,reach):
    far=np.stack([away(*p[1:]) for p in parts])-edge;nearest=far.argmin(0)
    a,b=whole.mean(2),behind.mean(2);dark=np.clip(1-a/np.maximum(b,1),0,1);light=np.clip((a-b)/(255.1-b),0,1);shade=np.maximum(dark,light);shade[shade<.006]=0
    for k,(name,x,y,w,h,r) in enumerate(parts):
        solid=np.clip(.5-far[k],0,1);around=shade*(nearest==k)*np.clip((reach-far[k])/6,0,1)
        rgb=np.where((solid>0)[...,None],whole,np.where((light>dark)[...,None],255.,0.));m=edge+reach
        save(clear(rgb,np.where(solid>0,np.maximum(solid,around),around)).crop((x-m,y-m,x+w+m,y+h+m)),name,quality=90,alpha_quality=95)
big=lambda a,b,c,d:[(a,43,1180,497,210,49),(b,563,1180,497,210,49),(c,43,1413,497,426,49),(d,563,1413,497,426,49)]
screen=lambda n:(n,44,215,1016,918,47)
cut(chrono,empty,[screen('screen-chronograph')]+big('reset-up','recall-up','split-up','start-up'),8,32)
cut(np.where((away(*screen('')[1:])<0)[...,None],bare,train),empty,[screen('screen-training')]+big('previousExercise-up','nextExercise-up','restReset-up','restToggle-up'),8,32)
os.remove(OUT+'restToggle-up.webp')   # the same key as START STOP
cut(train,bare,[(n+'-up',x,1032,105,74,20) for n,x in(('dayMinus',90),('dayPlus',354),('restMinus',644),('restPlus',908))],8,16)
# A key's three depths going down, one below the other.
for n in('reset','recall','split','start','previousExercise','nextExercise','restReset','dayMinus','dayPlus','restMinus','restPlus'):
    ims=[load(f'{n}-{i}') for i in(1,2,3)];w,h=ims[0].size;s=Image.new('RGB',(w,h*3))
    for i,im in enumerate(ims):s.paste(im,(0,h*i))
    save(s,n,quality=88)
# The window: as clear as the light that gets through, with the shine as its colour.
a,b=(np.asarray(load(n)).astype(float) for n in('lcd1','lcd0'));d=a-b;h,w=d.shape[:2]
top=np.percentile(d[h//4:-h//8,w//8:-w//8].reshape(-1,3),97,axis=0)
A=np.clip(np.maximum(1-np.clip((d/top).mean(2),0,1),b.max(2)/255),1e-4,1);C=np.clip(b/A[...,None],0,255)
save(Image.fromarray(np.dstack([C,A*255]).round().astype('uint8'),'RGBA'),'window',quality=92,alpha_quality=100)
