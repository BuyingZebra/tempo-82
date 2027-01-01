"""Cuts the 3D pictures into what the app loads. See scene.py. places.py has their places."""
import sys,os,numpy as np
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from places import *
IN=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2].rstrip('/')+'/' if len(sys.argv)>2 else os.path.dirname(os.path.abspath(__file__))+'/../'
W,H=round(CASE[0]/PX),round(CASE[1]/PX)
load=lambda n:np.asarray(Image.open(IN+n+'.png').convert('RGB')).astype(float)
whole=lambda n:load(n)[53:53+H,48:48+W]
def save(a,n,**k):Image.fromarray(a.round().clip(0,255).astype('uint8')).save(OUT+n+'.webp',method=6,**k)
crop=lambda a,x,y,w,h:a[y:y+h,x:x+w]
yy,xx=np.mgrid[:H,:W]+.5
def away(place):   # how many pixels each pixel is from an opening
    x,y,w,h=(v/PX for v in place);r=radius(place)/PX;qx,qy=abs(xx-x-w/2)-w/2+r,abs(yy-y-h/2)-h/2+r;return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
# Laid over `behind`, this gives `seen` again. It is as clear as it can be: only the shadow and the light that differ.
def layer(seen,behind,least=1.5):
    d=seen-behind;a=np.maximum(np.where(d<0,-d/np.maximum(behind,1),d/np.maximum(255-behind,1)).max(2),0);a[abs(d).max(2)<least]=0;a=a.clip(0,1)
    return np.where(a[...,None]>0,behind+d/np.maximum(a,1e-3)[...,None],0),a
around=lambda box,m:(box[0]-m,box[1]-m,box[2]+2*m,box[3]+2*m)
rgba=lambda rgb,a:np.dstack([rgb,a*255])
# The shadow of the case on the ground, and the side of the case below it. A picture, because the iPhone draws such a
# box-shadow with a dark square at one corner. Each: to the right, down, blur, smaller by, colour, strength; the last on top.
m=AROUND_CASE;gy,gx=np.mgrid[:H+2*m,:W+2*m]+.5;gx-=m;gy-=m
def shape(dx,dy,less):
    r=(ROUND_CASE-less)/PX;qx,qy=abs(gx-dx/PX-W/2)-W/2+less/PX+r,abs(gy-dy/PX-H/2)-H/2+less/PX+r
    return (.5-(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r)).clip(0,1)
def blurred(a,s):
    k=np.exp(-.5*(np.arange(-int(3*s)-1,int(3*s)+2)/s)**2);k/=k.sum();line=lambda v:np.convolve(v,k,'same')
    return np.apply_along_axis(line,0,np.apply_along_axis(line,1,a))
rgb,A=np.zeros((*gx.shape,3)),np.zeros(gx.shape)
for dx,dy,blur,less,colour,strength in((.26,.26,.5,.06,(0,0,0),.467),(.09,.09,.1,0,(0,0,0),.4),(.035,.035,.02,0,(143,137,127),1)):
    a=blurred(shape(dx,dy,less),blur/2/PX)*strength
    if max(colour):colour=np.where((gy>BUMPER['top']/PX)[...,None],(31,30,29),colour)   # the side of the rubber
    rgb=rgb*(1-a[...,None])+a[...,None]*colour;A=A*(1-a)+a
save(rgba(rgb/np.maximum(A,1e-4)[...,None],A*(1-shape(0,0,0))),'shadow',quality=90,alpha_quality=100)
case,chrono,train,screen=(whole(n) for n in('case','chrono-up','train-up','train-screen'))
# The tray with the pills in it: the same on both pages, and without the light that the empty case lets in around it.
tray=(away(TRAY)<4)&(away(KEYS['reset'])>.8)&(away(KEYS['recall'])>.8);case[tray]=chrono[tray]
save(case,'case',quality=96)   # high, or the fine texture is lost
# The print on the case: what the finished case has there and the empty one has not.
b=pixels(HEADER);d=abs(chrono-case).max(2);save(crop(rgba(chrono,((d-4)/8).clip(0,1)),*b),'header',quality=92,alpha_quality=100)
free=chrono.copy();x,y,w,h=b;free[y:y+h+4,x-4:x+w+4]=case[y:y+h+4,x-4:x+w+4]
free_train=train.copy();free_train[y:y+h+4,x-4:x+w+4]=case[y:y+h+4,x-4:x+w+4]
# A part at rest fills its opening. Around that it is clear, but for the shadow and the light that it gives the case.
# Between two parts they share it, and the one blends into the other: a hard border would show as a fine line once the
# pictures are scaled. Both have the same colour there, so what one lets through times what the other lets through is right. Where parts meet, they
# reach all the way to each other. Elsewhere they fade out.
def parts(seen,behind,places,rim,reach,pressed):
    far=np.stack([away(p) for p in places.values()]);share=np.exp(-far/3);share/=share.sum(0)
    for k,(n,p) in enumerate(places.items()):
        others=np.delete(far,k,0).min(0) if len(far)>1 else far[k]+99
        inside=(far[k]<.8).astype(float);mine=share[k]*((reach-far[k])/np.where(others<reach+5,2,6)).clip(0,1);box=around(pixels(p,rim),reach)
        rgb,a=layer(seen,behind);sheet=[crop(rgba(np.where(inside[...,None]>0,seen,rgb),np.maximum(inside,(others>=.8)*(1-(1-a.clip(0,.999))**mine))),*box)]
        # Going down: over what is seen at rest, only what changes, up to the openings of its neighbours. Never a copy of what
        # is around it: a browser may put a picture half a pixel off, and then a line on the frame is seen to jump.
        if pressed(n):
            soft=np.maximum(inside,(others>=.8)*((reach-far[k])/8).clip(0,1))
            for i in range(1,STEPS):
                a=load(f'{n}-{i}');assert a.shape[:2]==(box[3],box[2]),(n,a.shape,box);rest,core,edge=(crop(v,*box) for v in(seen,inside,soft));rgb,alpha=layer(a,rest,3);sheet.append(rgba(np.where(core[...,None]>0,a,rgb),np.maximum(core,alpha*edge)))
        yield n,np.concatenate(sheet)
both=lambda screen,keys:{screen:SCREEN,**keys}
for name,seen,keys in(('screen-chronograph',free,KEYS),('screen-training',np.where((away(SCREEN)<0)[...,None],screen,free_train),TRAINING)):
    for n,sheet in parts(seen,case,both(name,keys),1,AROUND,lambda n:n in keys and n!='restToggle'):
        if n!='restToggle':save(sheet,n if n==name else 'key-'+n,quality=90,alpha_quality=95)
for n,sheet in parts(train,screen,SMALL,3,AROUND_SMALL,lambda n:True):save(sheet,'key-'+n,quality=90,alpha_quality=95)
# The window: as clear as the light that gets through, with the shine as its colour.
a,b=load('lcd1'),load('lcd0');d=a-b;h,w=d.shape[:2]
top=np.percentile(d[h//4:-h//8,w//8:-w//8].reshape(-1,3),97,axis=0)
A=np.clip(np.maximum(1-np.clip((d/top).mean(2),0,1),b.max(2)/255),1e-4,1)
save(rgba(b/A[...,None],A),'window',quality=92,alpha_quality=100)
