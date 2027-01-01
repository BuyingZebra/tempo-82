"""Where everything is on the front: the one list for the 3D scene and for the app.

In rem, from the corner of the case: left, top, width, height of each opening in the case or in the screen.
After a change: python3 case/bake/places.py writes places.css, and the pictures must be made again (scene.py),
because the holes, the light and the shadows are theirs.
"""
import math,os
CASE=(9.384,16.099)
HEADER=(.382,.4195,8.62,1.12)
SCREEN=(.382,1.8395,8.62,7.78)
LCD=(.742,2.4995,7.9,5.9)
# The dark tray with the two pills, and the rubber that holds the case from below, with its arms up both sides.
TRAY=(.477,9.92,8.43,1.1)
BUMPER=dict(top=11.05,side=.6,bottom=.53)
ROW1,ROW2,LEFT,RIGHT,PILL,PILR=(10.08,.78),(11.26,4.14),(.737,3.89),(4.757,3.89),(.952,3.4),(5.032,3.4)
key=lambda column,row:(column[0],row[0],column[1],row[1])
KEYS=dict(reset=key(PILL,ROW1),recall=key(PILR,ROW1),split=key(LEFT,ROW2),start=key(RIGHT,ROW2))
TRAINING=dict(previousExercise=KEYS['reset'],nextExercise=KEYS['recall'],restReset=KEYS['split'],restToggle=KEYS['start'])
SMALL={n:(x,8.765,1,.62) for n,x in(('dayMinus',.752),('dayPlus',2.922),('restMinus',5.462),('restPlus',7.632))}
ROUND,ROUND_SCREEN,ROUND_SMALL,ROUND_CASE=.3,.4,.31,.47
radius=lambda place:ROUND_SCREEN if place==SCREEN else min(ROUND,place[3]/2) if place[3]>2 else place[3]/2   # of an opening: the low ones are pills
# The pictures: one pixel is .0085rem. A part's box is its opening and the little that is seen around it. The picture
# of the part reaches further, for its shadow.
STEPS=8   # the pictures of a key: at rest, and seven on the way down
PX=.0085;AROUND,AROUND_SMALL,AROUND_CASE=40,24,106
def pixels(place,rim=1):
    x,y,w,h=(v/PX for v in place);l,t=math.floor(x-rim),math.floor(y-rim);return l,t,math.ceil(x+w+rim)-l,math.ceil(y+h+rim)-t
def union(boxes):
    l,t=min(b[0] for b in boxes),min(b[1] for b in boxes);return l,t,max(b[0]+b[2] for b in boxes)-l,max(b[1]+b[3] for b in boxes)-t
def css():
    def rem(v):
        t=f'{v*PX:.4f}'.rstrip('0').rstrip('.');t=t[1:] if t.startswith('0.') else t;return t+'rem' if t!='0' else '0'
    def rule(names,box,parent=(0,0)):return f"{names}{{left:{rem(box[0]-parent[0])};top:{rem(box[1]-parent[1])};width:{rem(box[2])};height:{rem(box[3])}}}\n"
    s=pixels(SCREEN);k={n:pixels(b) for n,b in KEYS.items()};keys=union(k.values());same={v:n for n,v in zip(TRAINING,KEYS)}
    out='/* Written by case/bake/places.py, not by hand. */\n'+f':root{{--steps:{STEPS}}}\n'+rule('.instrument>header',pixels(HEADER))+rule('.screen',s)+rule('.keys',keys)
    for n,b in k.items():out+=rule(f'#{n},#{same[n]}',b,keys)
    small={n:pixels(b,3) for n,b in SMALL.items()}
    out+=rule('.glass',[v/PX for v in LCD],s)+rule('.window',pixels(LCD,0),s)
    for pair,names in(('dayKeys',('dayMinus','dayPlus')),('restKeys',('restMinus','restPlus'))):
        u=union([small[n] for n in names]);out+=rule('#'+pair,u,s)
        for n in names:out+=rule('#'+n,small[n],u)
    out+=f'.instrument:before{{inset:-{rem(AROUND_CASE)}}}\n'
    out+=f'.screen:before,.keycap:before,.keycap i{{inset:-{rem(AROUND)}}}\n.pair .keycap:before,.pair .keycap i{{inset:-{rem(AROUND_SMALL)}}}\n'
    return out
FILE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../places.css')
if __name__=='__main__':open(FILE,'w').write(css())
