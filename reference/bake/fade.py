"""Learns the fade from samples.mjs and prints it as one line of text for baked.js.
Two numbers stand for a segment: the lean of its middle and quarter-depth molecules.
Seven tables of 20 x 20 give their change per ms, off and on, and the darkness of red,
green and blue, which differ on the way: clearing is bluish and darkening brownish."""
import base64,glob,json,sys
import numpy as np
from scipy.sparse import coo_matrix,vstack
from scipy.sparse.linalg import lsqr
folder,N=sys.argv[1],20
read=lambda kind:{f.split('_')[-1][:-5]:np.array(json.load(open(f))) for f in sorted(glob.glob(f'{folder}/{kind}_*.json'))}
rows=np.vstack(list(read('train').values()))
lag=lambda m,q:q-.72*m
lo=np.array([rows[:,3].min(),lag(rows[:,3],rows[:,4]).min()]);hi=np.array([rows[:,3].max(),lag(rows[:,3],rows[:,4]).max()])
lo=np.round(lo-.001,4);hi=np.round(hi+.001,4)
def at(m,q):
    u=np.clip((m-lo[0])/(hi[0]-lo[0]),0,1)*(N-1);v=np.clip((lag(m,q)-lo[1])/(hi[1]-lo[1]),0,1)*(N-1)
    i=np.minimum(u.astype(int),N-2);j=np.minimum(v.astype(int),N-2);f=u-i;h=v-j;r=np.arange(len(u))
    return coo_matrix((np.r_[(1-f)*(1-h),f*(1-h),(1-f)*h,f*h],(np.r_[r,r,r,r],np.r_[i*N+j,(i+1)*N+j,i*N+j+1,(i+1)*N+j+1])),shape=(len(u),N*N)).tocsr()
def smooth(w):
    I=np.arange(N*N).reshape(N,N);out=[]
    for J in (I,I.T):
        t=np.stack([J[:-2],J[1:-1],J[2:]],-1).reshape(-1,3);n=len(t)
        out.append(coo_matrix((np.tile([w,-2*w,w],n),(np.repeat(np.arange(n),3),t.ravel())),shape=(n,N*N)))
    return vstack(out)
fit=lambda A,y,w:lsqr(vstack([A,smooth(w)]).tocsr(),np.r_[y,np.zeros(2*N*(N-2))],iter_lim=3000,atol=1e-10,btol=1e-10)[0]
tables=[]
for on in (0,1):
    k=rows[rows[:,0]==on];A=at(k[:,1],k[:,2])
    tables+=[fit(A,(k[:,3]-k[:,1])*100,.02)/100,fit(A,(k[:,4]-k[:,2])*100,.02)/100]
k=rows[rows[:,5]>-5];A=at(k[:,3],k[:,4]);tables+=[fit(A,k[:,c],.05) for c in (5,6,7)]
scales=[float(f'{abs(t).max():.6g}') for t in tables]
packed=np.concatenate([np.round(t/s*32767) for t,s in zip(tables,scales)]).astype('<i2')
back=[packed[i*N*N:(i+1)*N*N]/32767*s for i,s in enumerate(scales)]
for name,t in read('test').items():
    m=q=np.array([np.radians(2)]);miss=[]
    for on,_,_,_,_,*dark in t:
        B=at(m,q);m,q=m+B@back[2*int(on)],q+B@back[2*int(on)+1]
        if dark[0]>-5:miss.append([(at(m,q)@back[4+c])[0]-dark[c] for c in range(3)])
    miss=np.array(miss);print(name,'rms %.3f worst %.3f'%(np.sqrt((miss**2).mean()),abs(miss).max()),file=sys.stderr)
print(json.dumps({'size':N,'low':lo.tolist(),'high':hi.tolist(),'scales':scales,'tables':base64.b64encode(packed.tobytes()).decode()},separators=(',',':')))
