# Les robes : la couleur de chaque point de la peau est refaite d'apres sa place sur le corps (en metres) ; on garde du modele le dessin du poil, les yeux, le mufle, le pis et les onglons.
from lib import *
from forme import vache,mouton
from scipy.ndimage import gaussian_filter as gf,distance_transform_edt as edt
import io
def carte(P,U,F,N,h,V=None):   # pour chaque point de l'image : sa place et sa normale sur le corps
    pos=np.zeros((h,h,3)); nor=np.zeros((h,h,3)); ok=np.zeros((h,h),bool); att=np.zeros((h,h)); V=np.zeros(len(P)) if V is None else V
    for t in F:
        a=U[t]*h-.5; x0,y0=np.floor(a.min(0)-.6).astype(int); x1,y1=np.ceil(a.max(0)+.6).astype(int); x0=max(x0,0);y0=max(y0,0);x1=min(x1,h-1);y1=min(y1,h-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(a[1,0]-a[0,0])*(a[2,1]-a[0,1])-(a[2,0]-a[0,0])*(a[1,1]-a[0,1])
        if abs(d)<1e-9 or X.size==0: continue
        b=((X-a[0,0])*(a[2,1]-a[0,1])-(a[2,0]-a[0,0])*(Y-a[0,1]))/d; c=((a[1,0]-a[0,0])*(Y-a[0,1])-(X-a[0,0])*(a[1,1]-a[0,1]))/d; m=(b>-.06)&(c>-.06)&(b+c<1.06)
        if not m.any(): continue
        w=np.stack([1-b-c,b,c],-1)[m]; pos[Y[m],X[m]]=w@P[t]; nor[Y[m],X[m]]=w@N[t]; att[Y[m],X[m]]=w@V[t]; ok[Y[m],X[m]]=True
    i=edt(~ok,return_distances=False,return_indices=True); return pos[i[0],i[1]],nor[i[0],i[1]],ok,att[i[0],i[1]]
def bruit(p,f,g=0):   # bruit lisse dans l'espace du corps
    q=p*f+g; i=np.floor(q).astype(int); u=q-i; u=u*u*(3-2*u); r=0
    H=lambda a,b,c: ((np.sin(a*127.1+b*311.7+c*74.7+g)*43758.5453)%1)
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1): r=r+H(i[...,0]+dx,i[...,1]+dy,i[...,2]+dz)*np.where(dx,u[...,0],1-u[...,0])*np.where(dy,u[...,1],1-u[...,1])*np.where(dz,u[...,2],1-u[...,2])
    return r*2-1
C=lambda *a: np.array(a,float)
mix=lambda a,b,t: a*(1-t[...,None])+b*t[...,None]
def jpg(a,s,q):
    b=io.BytesIO(); Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((s,s),Image.LANCZOS).save(b,'JPEG',quality=q,optimize=True,subsampling=1); return b.getvalue()
def detail(im,lo=.72,hi=1.28,k=.75):   # le dessin du poil, sans l'eclairage peint
    L=im@C(.3,.59,.11); B=gf(L,7); return np.clip(1+(L/np.maximum(B,12)-1)*k,lo,hi)
def detail2(im,m,lo=.78,hi=1.22,k=.8):   # le meme, mais chaque plage comparee a elle-meme : pas de lisere fantome aux bords des taches
    L=im@C(.3,.59,.11); a=ss(.92,.99,gf(m,1.6)); b=ss(.08,.01,gf(m,1.6)); d=np.ones_like(L); w=0
    for q in (a,b): B=gf(L*q,7)/np.maximum(gf(q,7),1e-3); d=d*(1-q)+np.clip(1+(L/np.maximum(B,12)-1)*k,lo,hi)*q
    return d
def robes_vache(t0,h=1024):
    P,U,F,X=vache(True); N=normals(P,F); p,n,ok,pis=carte(P,U,F,N,h,X['pis'].astype(float)); P0=src('src/Cow.glb')[0]; Eo=P[np.argmin(((P0-C(.13,1.215,.995))**2).sum(1))]; im=np.asarray(Image.open(t0).convert('RGB').resize((h,h)),float); x,y,z=p[...,0],p[...,1],p[...,2]; ax=np.abs(x)
    r,g,b=im[...,0],im[...,1],im[...,2]; mx=im.max(-1); sat=(mx-im.min(-1))/np.maximum(mx,1)
    rouge=ss(.50,.60,gf(sat,1.0))*(r>g*1.35)          # les plages de couleur
    D=detail2(im,rouge)[...,None]
    mufle=(z>1.36)&(y<1.24)&(y>1.0); rose=(ss(.02,.12,(b-g*.93)/np.maximum(g,1)+.02))   # rose : le bleu ne descend pas
    pis=np.clip(pis*ss(.80,.62,y)*1.1,0,1)
    onglon=ss(.105,.075,y); oeil=np.exp(-(((ax-Eo[0])/.045)**2+((y-Eo[1])/.027)**2+((z-Eo[2])/.034)**2)**2)
    mr=gf(((z>1.40)&(y>1.07)&(y<1.20)).astype(float),3)
    rouge=np.where(y<.5,0,rouge)*(1-pis)*(1-np.clip(mr*1.2,0,1)); b1=bruit(p,3,5); b2=bruit(p,11,2); b3=bruit(p,40,7); var=1+.05*b1+.04*b2+.03*b3
    ombre=1-.16*ss(.95,.55,y)*(y>.45)-.10*ss(-.1,-.9,n[...,1])   # le dessous, un peu plus terne
    boue=np.clip(ss(.62,.12,y)*(.38+.55*b2)+.30*ss(.80,.60,y)*np.clip(b1+.25,0,1)*(1-pis)+.45*ss(-.35,-.62,z)*ss(1.0,.8,y)*np.clip(bruit(p,7,9)+.05,0,1),0,.72)
    def fini(R,pk=1.,peau=(188,132,120),nez=(196,146,134),corne=(62,50,42),bmul=1.):
        R=R*D*var[...,None]*ombre[...,None]; R=mix(R,C(*peau)*D,np.clip(pis,0,1)*(pk+(1-pk)*ss(.62,.55,y))); nz=np.clip(mr,0,1); R=mix(R,C(*nez)*D*(1+.0*x[...,None]),nz*.85)
        R=mix(R,C(96,78,56)*D*(1+.1*b3[...,None]),boue*bmul); R=mix(R,C(*corne)*D*(1+.18*b2[...,None]),onglon)
        nar=(im@C(.3,.59,.11)<70)&(z>1.38); R=np.where(nar[...,None],R*.35,R); e=np.clip(oeil*1.25,0,1); return mix(R,im*np.clip(1-.25*(gf(sat,1)>.5),0,1)[...,None]*.85,e)
    froment=ss(1.30,1.42,z)*.9*(y<1.3)+np.exp(-((ax-.12)/.05)**2-((y-1.25)/.06)**2-((z-1.22)/.08)**2)*.75+ss(.84,.60,y)*.85+ss(.13,.03,ax)*ss(.9,.7,y)*.4+ss(-.3,-.8,n[...,1])*.4; froment=np.clip(froment+.12*b1,0,1)
    T={}
    T['MONTBELIARDE']=fini(mix(np.ones_like(im)*C(214,203,186),C(126,56,31)*(1+.10*b1[...,None]),rouge))
    T['HOLSTEIN']=fini(mix(np.ones_like(im)*C(212,206,194),C(30,27,26)*(1+.20*b1[...,None]),rouge),nez=(120,100,96))
    T['CHAROLAISE']=fini(mix(np.ones_like(im)*C(205,190,164),C(188,166,132),np.clip(.5+.6*b1+.4*ss(.9,.6,y),0,1)),pk=.25,nez=(204,158,142))
    T['LIMOUSINE']=fini(mix(C(134,72,36)*np.ones_like(im)*(1+.08*b1[...,None]),C(186,138,92),froment),pk=.25,nez=(186,140,122))
    T['SALERS']=fini(mix(C(84,36,22)*np.ones_like(im)*(1+.10*b1[...,None]),C(112,56,36),froment*.6),pk=.25,nez=(150,104,92),bmul=.8)
    tach=ss(-.02,.16,b2+.55*bruit(p,23,3)+.35*b1); T['NORMANDE']=fini(mix(np.ones_like(im)*C(208,196,176),C(92,52,32),np.clip(np.where(z>1.0,np.where(ax<.10,.05,.85)*(1-ss(1.34,1.40,z)),np.maximum(rouge*.92,tach*.85))*ss(.55,.75,y),0,1)))
    return T
def robes_mouton(t0,h=1024):
    P,U,F,X=mouton(True); N=normals(P,F); p,n,ok,lai=carte(P,U,F,N,h,X['laine'].astype(float)); P0=src('src/Sheep.glb')[0]; Eo=P[np.argmin(((P0-C(.09,.85,.645))**2).sum(1))]; im=np.asarray(Image.open(t0).convert('RGB').resize((h,h)),float); x,y,z=p[...,0],p[...,1],p[...,2]; ax=np.abs(x); D=detail(im,.70,1.18,.85)[...,None]
    tete=1-lai; tete=tete*(y>.40); patte=ss(.235,.20,y); L=im@C(.3,.59,.11); gris=gf(L,3); laineux=np.clip(.35+.65*gris/185,.84,1.05)[...,None]
    b1=bruit(p,4,5); b2=bruit(p,16,2); b3=bruit(p,55,7); oeil=np.exp(-(((ax-Eo[0])/.028)**2+((y-Eo[1])/.017)**2+((z-Eo[2])/.021)**2)**2)
    boue=np.clip(ss(.42,.26,y)*(.35+.5*b2)+.3*ss(-.3,-.46,z)*(y<.6)*np.clip(b1+.4,0,1),0,.65); onglon=ss(.055,.035,y)
    T={}
    for k,(la,fa) in {'BLANC':((196,184,158),(206,192,172)),'TETE_NOIRE':((190,180,158),(38,33,30))}.items():
        b4=bruit(p,95,11); R=C(*la)*laineux*(1+(D-1)*.55)*(1+.05*b1+.04*b2+.08*b3+.09*b4-.10*np.clip(bruit(p,30,4),0,1))[...,None]*(1-.16*ss(.5,.3,y)*(y>.22))[...,None]
        t=np.clip(tete*np.where(im[...,2]>im[...,0]*.55,1,1),0,1); m=np.clip(np.maximum(t,patte),0,1); R=mix(R,C(*fa)*D*(1+.06*b2[...,None]),m); R=mix(R,C(104,86,62)*D,boue*(1-tete)); R=mix(R,C(54,44,38)*D,onglon)
        nz=ss(.695,.71,z)*(y<.60); R=mix(R,C(120,86,80)*D if k=='BLANC' else C(24,20,20)*D,nz*.8); T[k]=mix(R,im*.8,np.clip(oeil*1.3,0,1))
    return T
if __name__=='__main__':
    import sys; o=sys.argv[1]
    for n,f in (('vache',robes_vache),('mouton',robes_mouton)):
        T=f(f'{o}/{n}_t0.jpg')
        for k,a in T.items(): b=jpg(a,512,80); open(f'{o}/robe_{k}.jpg','wb').write(b); print(k,len(b)//1024,'Ko')
    for n,f,L in (('vache',vache,['MONTBELIARDE','HOLSTEIN','CHAROLAISE','LIMOUSINE','SALERS','NORMANDE']),('mouton',mouton,['BLANC','TETE_NOIRE'])):
        P,U,F=f(); N=normals(P,F)
        for k in L: saveglb(f'{o}/r_{k}.glb',P,N,U,F,open(f'{o}/robe_{k}.jpg','rb').read())
