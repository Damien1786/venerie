# La forme : les proportions du modele d'origine (un veau trapu aux gros membres) ramenees a celles d'une vache et d'une brebis adultes.
from lib import *
def curve(kx,ky):   # interpolation monotone lisse
    from scipy.interpolate import PchipInterpolator as Pc
    f=Pc(kx,ky); a,b=kx[0],kx[-1]; da,db=f(a,1),f(b,1); return lambda x: np.where(x<a,ky[0]+(x-a)*da,np.where(x>b,ky[-1]+(x-b)*db,f(np.clip(x,a,b))))
def legfix(P,legw,ky,kr,ytop,rz,kcx=1.0,lift=0.0):
    # leg : masque des points du membre ; centre de la coupe a chaque hauteur, puis on amincit autour
    leg=legw>.5; Q=P.copy(); y=P[:,1]; ys=np.linspace(0,ytop,16); cx=[];cz=[]
    for a in ys:
        m=leg&(np.abs(y-a-lift*(1-ss(0,.6,y)))<.045)&(y<ytop+.03)
        q=P[m] if m.sum()>8 else None
        cx.append(np.nan if q is None else (q[:,0].min()+q[:,0].max())/2); cz.append(np.nan if q is None else (q[:,2].min()+q[:,2].max())/2)
    cx,cz=np.array(cx),np.array(cz); g=~np.isnan(cx); 
    from scipy.ndimage import gaussian_filter1d as gf
    yo=np.where(legw>.02,y,0); X=np.interp(yo,ys[g],gf(cx[g],1)); Z=np.interp(yo,ys[g],gf(cz[g],1)); k=np.interp(yo,ky,kr); w=legw*(1-ss(ytop-.18,ytop,y))*(1-ss(rz*.8,rz,np.abs(P[:,2]-Z)))
    kk=1+(k-1)*w; Q[:,0]=X+(P[:,0]-X)*kk; Q[:,2]=Z+(P[:,2]-Z)*kk; return Q,(ys[g],cx[g],cz[g])
def adj(P,F):   # voisinage des sommets soudes par position
    import scipy.sparse as sp
    k=np.round(P*2e4).astype(int); _,inv=np.unique(k,axis=0,return_inverse=True); inv=inv.ravel(); G=inv[F]; a=np.r_[G[:,0],G[:,1],G[:,2]]; b=np.r_[G[:,1],G[:,2],G[:,0]]; n=inv.max()+1
    A=sp.coo_matrix((np.ones(len(a)*2),(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel(); return inv,sp.diags(1/np.maximum(d,1))@A,n
def lisse(W,A,it):   # adoucit une ponderation sur la peau
    inv,M,n=A; W=np.asarray(W,float); one=W.ndim==1; W=W[:,None] if one else W; V=np.zeros((n,W.shape[1])); V[inv]=W
    for _ in range(it): V=.5*V+.5*(M@V)
    V=V[inv]; return V[:,0] if one else V
def flood(P,F,A,seed,stop):   # de proche en proche depuis un point, sans passer la barriere
    inv,M,n=A; ok=np.zeros(n,bool); ok[inv]=~stop; v=np.zeros(n,bool); v[inv[np.argmin(((P-np.array(seed))**2).sum(1))]]=True; B=(M>0)
    while True:
        w=(B@v)&ok|v
        if w.sum()==v.sum(): break
        v=w
    return v[inv]
def vache(plus=False):
    P,U,F=src('src/Cow.glb'); x,y,z=P.T
    # les posterieurs du modele sont 10 cm plus haut que les anterieurs : on les pose a terre
    P=P.copy(); A=adj(P,F)
    tail=flood(P,F,A,(0,.31,-.79),(z>-.63)|((y>1.15)&(z>-.60)))
    udd=(np.abs(x)<.168)&(z>-.42)&(z<-.06)&(y>.33)&(y<.72); ul=lisse(udd,A,4)
    P[:,1]-=.105*(1-ss(.05,.72,y))*ss(-.05,-.3,z)*lisse((z>-.66)&~udd&~tail,A,4); x,y,z=P.T
    for s in (1,-1):
        fr=(x*s>.035)&(z>.36)&(z<.68)&(y<.74); hd=(x*s>.06)&(z<-.2)&(z>-.64)&(y<.80)&~udd&~tail
        P,_=legfix(P,lisse(fr,A,3),[0,.09,.14,.30,.38,.44,.58,.74],[.80,.78,.60,.56,.68,.70,.80,1],.74,.16)
        P,_=legfix(P,lisse(hd,A,3),[0,.09,.14,.34,.44,.50,.62,.80],[.80,.76,.58,.54,.68,.72,.86,1],.80,.24)
    x,y,z=P.T; legW=(1-ss(.50,.72,y))*(1-tail)*(1-ul)
    Z=curve([-.83,-.62,-.45,0,.5,.68,.82,1.24],[-1.0,-.78,-.60,0,.66,.86,1.08,1.52])
    nz=Z(z)
    for zc,m in ((-.45,(z<.05)&~tail),(.50,(z>.3)&(z<.72))):   # aux membres, on deplace sans etirer
        nz=np.where(m,nz*(1-legW)+(Z(zc)+(z-zc)*1.02)*legW,nz)
    Y=curve([0,.12,.52,1.0,1.3,1.42],[0,.12,.57,1.07,1.385,1.50]); ny=Y(y); hd=ss(.78,.86,z)
    nx=x*(1-.13*ss(.5,.8,y)*(1-hd)); nx=np.where((y<.6)&~udd,x*.93,nx)
    Q=np.c_[nx,ny,nz]
    # la tete : un peu plus petite et plus longue, le toupet couche
    c=np.array([0,1.32,1.12]); k=1-.10*hd[:,None]; Q=c+(Q-c)*(1+(k-1)*np.array([1.1,1.1,.3])); t=ss(1.30,1.42,y)*hd; Q[:,1]-=.022*t
    return (Q,U,F,dict(pis=lisse(udd,A,3),queue=tail)) if plus else (Q,U,F)
def mouton(plus=False):
    P,U,F=src('src/Sheep.glb'); P=P.copy(); x,y,z=P.T; P[:,1]-=np.where(z<.1,.045*(1-ss(.04,.34,y))*ss(0,-.2,z)*(z>-.44),0); x,y,z=P.T; A=adj(P,F)
    tail=flood(P,F,A,(0,.31,-.49),(np.abs(x)>.075)|(z>-.43)|((y>.80)&(z>-.44)))
    P[:,1]=np.where(tail,.84-(.84-y)*.30,y); P[:,2]=np.where(tail,-.44+(z+.44)*.8,z); P[:,0]=np.where(tail,x*1.25,x)   # la queue ecourtee
    for s in (1,-1):
        fr=(x*s>.02)&(z>.2)&(z<.42)&(y<.36); hd=(x*s>.02)&(z<-.2)&(y<.40)&(z>-.46)&~tail
        P,_=legfix(P,lisse(fr,A,2),[0,.05,.12,.24,.36],[.8,.74,.66,.78,1],.36,.13); P,_=legfix(P,lisse(hd,A,2),[0,.05,.12,.26,.40],[.8,.74,.66,.8,1],.40,.16)
    x,y,z=P.T; Z=curve([-.54,-.35,0,.3,.45,.80],[-.60,-.41,0,.35,.53,.93]); lw=1-ss(.26,.40,y); nz=Z(z)
    for zc,m in ((-.37,z<0),(.30,(z>.15)&(z<.43))): nz=np.where(m,nz*(1-lw)+(Z(zc)+z-zc)*lw,nz)
    hd=ss(.42,.52,z)*ss(.5,.62,y); Q=np.c_[x*(1-.10*ss(.35,.5,y)*(1-hd)),y,nz]; c=np.array([0,.80,.60]); Q=c+(Q-c)*(1-.10*hd[:,None])
    # la laine : des boucles serrees et non de gros choux — on lisse la toison (pas la face, ni les pattes, ni les oreilles)
    lt=lisse(((y>.36)&~((z>.56)&(y>.62)&(y<.92))&~((np.abs(x)>.17)&(z>.44)&(y>.72))).astype(float),A,3); V=lisse(Q,A,60); M=normals(V,F); d=((Q-V)*M).sum(1); Q=Q+(V+M*(d*.22+.006)[:,None]-Q)*lt[:,None]
    return (Q*.80,U,F,dict(laine=lt,queue=tail)) if plus else (Q*.80,U,F)
if __name__=='__main__':
    import sys; o=sys.argv[1]
    for n,f in (('vache',vache),('mouton',mouton)):
        Q,U,F=f(); T=open(f'{o}/{n}_t0.jpg','rb').read(); saveglb(f'{o}/{n}_forme.glb',Q,normals(Q,F),U,F,T); print(n,Q.min(0).round(2),Q.max(0).round(2),len(F))
