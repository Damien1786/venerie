# Le squelette (toutes les poses de repos sans rotation), les poids de peau et les allures. Plan du corps : (y, z) ; un angle > 0 abaisse la tete et recule le pied.
from lib import *
from forme import vache,mouton,adj,lisse
A2=np.array
SQ={'vache':dict(hips=(1.12,-.52),spine=(1.12,-.05),chest=(1.05,.42),neck1=(1.12,.66),neck2=(1.24,.90),head=(1.33,1.10),jaw=(1.14,1.17),ear=(.13,1.335,1.08),ny=(.60,.86),tail=[(1.37,-.80),(1.02,-.95),(.72,-.97)],pis=(.74,-.30),
        xa=.185,xr=.185,av=[(.98,.70),(.66,.60),(.37,.655),(.115,.665)],ar=[(.98,-.50),(.74,-.36),(.42,-.60),(.115,-.575)],toe=.07,mus=(1.06,1.50),
        Lav=(.45,.90,.70,1.02,.60,.72),Lar=(-.76,-.28,.76,1.08,.62,.80),jy=.035,walk=(.95,1.28,.64,.10),trot=(2.7,.66,.42,.16),brout=dict(drop=.05,pc=.13,n1=1.18,n2=.32,h=-1.05,av=.24,ext=1.42)),
    'mouton':dict(hips=(.52,-.29),spine=(.52,-.04),chest=(.50,.18),neck1=(.55,.29),neck2=(.62,.40),head=(.685,.50),jaw=(.60,.54),ear=(.075,.70,.515),ny=(.40,.54),tail=[(.655,-.41),(.60,-.445)],pis=None,
        xa=.097,xr=.125,av=[(.40,.31),(.265,.262),(.155,.268),(.05,.287)],ar=[(.43,-.28),(.305,-.20),(.185,-.343),(.05,-.318)],toe=.035,mus=(.55,.71),
        Lav=(.17,.40,.235,.40,.24,.29),Lar=(-.42,-.13,.27,.43,.25,.33),jy=.018,walk=(.70,.86,.63,.055),trot=(2.0,.46,.42,.08),brout=dict(drop=.018,pc=.12,n1=1.20,n2=.32,h=-1.10,av=.09,ext=1.32))}
rz=lambda a: A2([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])   # sur (y, z)
ang=lambda v: np.arctan2(v[1],v[0])
def bones(S):
    B=[('Hips',None,(0,)+S['hips']),('Spine','Hips',(0,)+S['spine']),('Chest','Spine',(0,)+S['chest']),('Neck1','Chest',(0,)+S['neck1']),('Neck2','Neck1',(0,)+S['neck2']),('Head','Neck2',(0,)+S['head']),('Jaw','Head',(0,)+S['jaw'])]
    for s,n in ((1,'L'),(-1,'R')): e=S['ear']; B.append(('Ear'+n,'Head',(s*e[0],e[1],e[2])))
    for i,t in enumerate(S['tail']): B.append((f'Tail{i+1}',f'Tail{i}' if i else 'Hips',(0,)+t))
    if S['pis']: B.append(('Pis','Hips',(0,)+S['pis']))
    for q,x,par,J in (('F',S['xa'],'Chest',S['av']),('H',S['xr'],'Hips',S['ar'])):
        for s,n in ((1,'L'),(-1,'R')):
            for k in range(4): B.append((f'{q}{"ABCD"[k]}{n}',par if k==0 else f'{q}{"ABCD"[k-1]}{n}',(s*x,)+J[k]))
    return B
def poids(S,B,Q,F,X):
    x,y,z=Q.T; ax=np.abs(x); n=[b[0] for b in B]; W=np.zeros((len(Q),len(B))); w=lambda k: n.index(k); u=S['hips'][0]/1.12
    j=lambda a,b,v: ss(a,b,v)
    # l'epine : bassin, dos, poitrail
    a=j(S['spine'][1]-.18*u,S['spine'][1]+.12*u,z); b=j(S['chest'][1]-.20*u,S['chest'][1]+.05*u,z); W[:,w('Hips')]=1-a; W[:,w('Spine')]=a*(1-b); W[:,w('Chest')]=a*b
    # l'encolure, la tete
    n1,n2,hd=A2(S['neck1']),A2(S['neck2']),A2(S['head']); d=hd-n1; L=np.hypot(*d); d=d/L; p=np.c_[y,z]-n1; t=p@d; lat=p@A2([-d[1],d[0]])
    t2=t+.35*np.clip(lat,0,9)   # la gorge part de plus loin que la nuque
    m=(z>S['neck1'][1]-.16*u); c1=j(-.13*u,.13*u,t2)*m*j(S['ny'][0],S['ny'][1],y)*j(S['neck1'][1]-.10*u,S['neck1'][1]+.10*u,z); tm=np.hypot(*(n2-n1)); c2=j(tm-.10*u,tm+.10*u,t2)*c1; dh=A2(S['mus'])-hd; c3=j(-.07*u,.05*u,(z-hd[1])+.30*(hd[0]-y))*c2
    ch=W[:,w('Chest')].copy(); W[:,w('Chest')]=ch*(1-c1); W[:,w('Neck1')]=ch*(c1-c2); W[:,w('Neck2')]=ch*(c2-c3); W[:,w('Head')]=ch*c3
    jaw=c3*j(S['jaw'][1]-.02*u,S['jaw'][1]+.10*u,z)*j(.0,-.03*u,(y-(S['jaw'][0]+(z-S['jaw'][1])*(S['mus'][0]-.045*u-S['jaw'][0])/(S['mus'][1]-S['jaw'][1])))); W[:,w('Jaw')]=W[:,w('Head')]*jaw; W[:,w('Head')]*=1-jaw
    for s,k in ((1,'EarL'),(-1,'EarR')):
        e=S['ear']; m=j(e[0]*.95,e[0]*1.25,x*s)*j(e[1]-.17*u,e[1]-.12*u,y)*(np.abs(z-e[2])<.16*u); 
        for h in ('Head','Neck2','Neck1','Jaw','Chest'): W[:,w(h)]*=1-m
        W[:,w(k)]=m
    # la queue
    q=X['queue']; T=S['tail']; W[q]=0; pr=np.ones(len(Q))
    for i in range(len(T)):
        nx=j(T[i+1][0]+.10*u,T[i+1][0]-.10*u,y) if i+1<len(T) else 0*y; W[q,w(f'Tail{i+1}')]=(pr*(1-nx))[q]; pr=pr*nx
    if S['pis']:
        pi=X['pis']*(~q)*j(.86,.62,y); W*=(1-pi)[:,None]; W[:,w('Pis')]+=pi
    # les membres
    for qd,J,(z0,z1,y0,y1,a0,a1) in (('F',S['av'],S['Lav']),('H',S['ar'],S['Lar'])):
        reg=j(z0-.03*u,z0+.03*u,z)*j(z1+.03*u,z1-.03*u,z)
        low=j(J[1][0]-.02*u,J[1][0]-.14*u,y); reg=np.maximum(reg*(1-low),low*(np.abs(z-(J[2][1]+J[3][1])/2)<.14*u))   # sous le coude : le membre entier
        L=reg*(1-ss(y0,y1,y))*j(.03*u,.09*u,ax)*~q
        if S['pis'] and qd=='H': L=L*(1-np.clip(X['pis']*1.0,0,1))
        for s,nn in ((1,'L'),(-1,'R')):
            l=L*(x*s>0); W*=(1-l)[:,None]; aw=ss(a0,a1,y); jy=S['jy']; kn=j(J[2][0]+jy,J[2][0]-jy,y); ft=j(J[3][0]+jy*.8,J[3][0]-jy*.8,y)
            for k,v in (('A',aw),('B',(1-aw)*(1-kn)),('C',(1-aw)*kn*(1-ft)),('D',(1-aw)*kn*ft)): W[:,w(qd+k+nn)]+=l*v
    W=lisse(W,adj(Q,F),5); i=np.argsort(-W,axis=1)[:,:4]; v=np.take_along_axis(W,i,1); v[v<.02]=0; return i,v/v.sum(1,keepdims=True)
class Pose:
    def __init__(s,S,B): s.S=S; s.B=B; s.n=[b[0] for b in B]; s.a={k:0. for k in s.n}; s.lat={}; s.T=A2([0.,0.]); s.tr={}   # angles locaux
    def monde(s):   # places et angles dans le plan
        P={};G={}
        for nme,par,p in s.B:
            p=A2(p[1:]); 
            if par is None: P[nme]=p+s.T; G[nme]=s.a[nme]
            else: o=(p-A2(s.B[s.n.index(par)][2][1:]))*s.tr.get(nme,1); P[nme]=P[par]+rz(G[par])@o; G[nme]=G[par]+s.a[nme]
        return P,G
    def pied(s,q,n,pt,g,sw):   # le bout du pied en pt (y, z), le pied penche de g ; sw : l'epaule ou la hanche
        J=s.S['av' if q=='F' else 'ar']; s.a[f'{q}A{n}']=sw; P,G=s.monde(); E=P[f'{q}B{n}']; rel=A2([-J[3][0],s.S['toe']]); f=A2(pt)-rz(g)@rel
        l1=A2(J[2])-A2(J[1]); l2=A2(J[3])-A2(J[2]); L1,L2=np.hypot(*l1),np.hypot(*l2); d=f-E; D=min(np.hypot(*d),(L1+L2)*.9995); D=max(D,abs(L1-L2)*1.02); c=np.arccos(np.clip((L1*L1+D*D-L2*L2)/(2*L1*D),-1,1))
        # le genou plie vers l'avant, le jarret vers l'arriere
        a1=ang(d)+(-c if q=='F' else c); k=E+L1*A2([np.cos(a1),np.sin(a1)]); a2=ang((E+D*d/np.hypot(*d))-k); w1=a1-ang(l1); w2=a2-ang(l2); wr=lambda v:(v+np.pi)%(2*np.pi)-np.pi
        s.a[f'{q}B{n}']=wr(w1-G[f'{q}A{n}']); s.a[f'{q}C{n}']=wr(w2-w1); s.a[f'{q}D{n}']=wr(g-w2)
    def quats(s):
        o=[]
        for n in s.n:
            ax=s.a[n]; ay,azz=s.lat.get(n,(0,0)); q=lambda a,k: A2([np.sin(a/2)*(k==0),np.sin(a/2)*(k==1),np.sin(a/2)*(k==2),np.cos(a/2)])
            def m(p,r): x1,y1,z1,w1=p; x2,y2,z2,w2=r; return A2([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2])
            o.append(m(m(q(ay,1),q(azz,2)),q(ax,0)))
        return A2(o)
def clip(S,B,nom,T,N,fn):
    t=np.linspace(0,T,N+1); Q=[];R=[];K={}
    for i in range(N+1):
        p=Pose(S,B); fn(p,(i%N)/N,t[i]); Q.append(p.quats()); K=p.tr; R.append((0,B[0][2][1]+p.T[0],B[0][2][2]+p.T[1]))
    Q=A2(Q); 
    for i in range(1,len(Q)): Q[i]*=np.where((Q[i]*Q[i-1]).sum(1)<0,-1,1)[:,None]
    tr={}
    for k,b in enumerate(B):
        if np.ptp(Q[:,k],0).max()<1e-4:
            if np.abs(Q[0,k,:3]).max()<1e-4: tr[(b[0],'rotation')]=Q[:,k]; continue
        tr[(b[0],'rotation')]=Q[:,k]
    # une piste immobile n'a besoin que de sa valeur : on la garde courte dans un second echantillonnage (cles 0 et T)
    tr[('Hips','translation')]=A2(R)
    nn=[b[0] for b in B]
    for k,f in K.items(): i=nn.index(k); v=(A2(B[i][2])-A2(B[nn.index(B[i][1])][2]))*f; tr[(k,'translation')]=np.tile(v,(N+1,1))   # l'encolure tendue pour paitre
    return (nom,t,tr)
S1=lambda u,f=1,p=0: np.sin(2*np.pi*(f*u+p))
def allure(S,v,T,d,h,ph,bob,sway,trot):
    Lg=v*T*d
    def f(p,u,t):
        p.T=A2([bob*(np.cos(4*np.pi*(u+(.12 if trot else .06)))-1.2),0]); 
        nod=(.05 if not trot else .03)*S1(u,2,.1); p.a['Neck1']=nod+(.10 if not trot else -.10); p.a['Neck2']=.05; p.a['Head']=-nod*.7-.10
        for q,J in (('F',S['av']),('H',S['ar'])):
            for n in 'LR':
                w=(u+ph[q+n])%1; z0=J[3][1]+S['toe']+(.02 if q=='F' else .02)*Lg
                if w<d: s=w/d; off=Lg*(.5-s); y=0; g=.40*ss(.78,1,s)
                else:
                    s=(w-d)/(1-d); off=Lg*(-.5+ss(0,1,s)); y=h*np.sin(np.pi*min(1,s*1.02))**1.1*(1.0 if q=='F' else .8); g=.40*(1-s)+.75*np.sin(np.pi*s)-.06*s
                    y=max(y,0)
                sw=-(.30 if q=='F' else .40)*off/(Lg*.5)*(.85 if not trot else 1)-(.18*np.sin(np.pi*(w-d)/(1-d)) if w>=d and q=='H' else 0)
                p.pied(q,n,(y,z0+off),g,sw)
        c=S1(u); p.lat={'Hips':(sway*c,.02*c),'Spine':(-sway*c,-.02*c),'Chest':(-sway*.6*c,0),'Neck1':(.6*sway*c,0),'Tail1':(0,.10*S1(u,1,.2)),'EarL':(0,.08*S1(u,2)),'EarR':(0,-.08*S1(u,2))}
        if len(S['tail'])>2: p.lat['Tail2']=(0,.14*S1(u,1,.1))
    return f
def debout(p,S,dy=0,av=0,rec=0):
    p.T=A2([dy,0]); 
    for q,J in (('F',S['av']),('H',S['ar'])):
        for n in 'LR': o=(av if n=='L' else -av*.5) if q=='F' else (rec if n=='R' else 0); p.pied(q,n,(0,J[3][1]+S['toe']+o),0,-.6*o/max(J[1][0],.1)*.6)
def rumine(p,t,k=1.,f=.95): c=2*np.pi*f*t; p.a['Jaw']+=k*.075*max(0,np.sin(c)); p.lat['Jaw']=(k*.07*np.cos(c),0)
def anims(nm,S,B):
    v,T,d,h=S['walk']; vt,Tt,dt,ht=S['trot']; u=S['hips'][0]/1.12; G=S['brout']; o=[]; big=nm=='vache'
    o.append(clip(S,B,'Walk',T,16,allure(S,v,T,d,h,{'HL':0,'FL':-.25,'HR':-.5,'FR':-.75},.012*u,.035,False)))
    o.append(clip(S,B,'Trot',Tt,14,allure(S,vt,Tt,dt,ht,{'HL':0,'FR':0,'HR':-.5,'FL':-.5},.022*u,.02,True)))
    def idle(p,w,t):
        debout(p,S,-.008*u,.06*u,-.10*u); tr=S1(w)*.5+.5; p.a['Neck1']+=.22+.05*S1(w,1,.2); p.a['Neck2']+=.04; p.a['Head']+=-.10
        p.lat.update({'Neck1':(.10*S1(w),0),'Neck2':(.10*S1(w),0),'Head':(.10*S1(w,1,-.04),0),'EarL':(.25*max(0,S1(w,3,.1))**4,.35*max(0,S1(w,3,.1))**4),'EarR':(-.25*max(0,S1(w,2,.4))**4,-.35*max(0,S1(w,2,.4))**4),'Tail1':(0,.10*S1(w,2))})
        if big: p.lat['Tail2']=(0,.35*S1(w,2,-.08)*(.4+.6*tr)); p.lat['Tail3']=(0,.35*S1(w,2,-.16)*(.4+.6*tr))
        rumine(p,t,1. if big else .5,1.0)
    o.append(clip(S,B,'Idle',8,64,idle))
    def eat(p,w,t):
        p.tr={'Neck2':G['ext'],'Head':G['ext']}
        debout(p,S,-G['drop'],G['av'],-.12*u); p.a['Spine']+=G['pc']*.4; p.a['Chest']+=G['pc']*.6
        for n,s in (('L',1),('R',-.5)): J=S['av']; p.pied('F',n,(0,J[3][1]+S['toe']+G['av']*s),0,-.35*s*G['av']/(.3*u))
        a=S1(w,1); b=S1(w,4); p.a['Neck1']+=G['n1']+.02*b; p.a['Neck2']+=G['n2']; p.a['Head']+=G['h']+.05*S1(w,4,.2)
        p.lat.update({'Neck1':(.16*a,0),'Neck2':(.06*a,0),'Head':(.10*a+.05*b,0),'Tail1':(0,.08*S1(w,2)),'EarL':(0,.3*max(0,S1(w,2,.3))**6),'EarR':(0,-.3*max(0,S1(w,2,.6))**6)})
        if big: p.lat['Tail2']=(0,.30*S1(w,2,-.08)); p.lat['Tail3']=(0,.30*S1(w,2,-.16))
        rumine(p,t,.8,1.0)
    o.append(clip(S,B,'Eat',6,48,eat))
    def lie(p,w,t):
        H=S['hips'][0]; J,K=S['av'],S['ar']; dy=-(.56 if big else 0.250); p.T=A2([dy,0]); p.a['Hips']=.02; br=.004*u*S1(w,3)
        for n,s in (('L',1),('R',-1)):   # anterieurs plies sous le poitrail, le genou en avant ; posterieurs ramenes le long du ventre
            p.pied('F',n,(.045*u,J[1][1]+.02*u+(.03*u if s>0 else -.02*u)),2.6,.10)
            p.pied('H',n,(.05*u,K[1][1]+(.16 if s>0 else .06)*u),1.25,-.80)
        p.a['Neck1']+=.12+.04*S1(w,1,.2); p.a['Head']+=-.02
        p.lat.update({'Hips':(0,.05),'HAL':(.15,.30),'HAR':(-.15,-.42),'FAL':(0,.06),'FAR':(0,-.10),'Neck1':(.16+.07*S1(w),0),'Neck2':(.10,0),'Head':(.08*S1(w,1,-.05),0),'EarL':(.2*max(0,S1(w,2,.1))**4,.35*max(0,S1(w,2,.1))**4),'EarR':(0,-.35*max(0,S1(w,3,.4))**4),'Tail1':(.10,.12)})
        if big: p.a['Tail1']=-.25; p.a['Tail2']=.9; p.a['Tail3']=.75; p.lat['Tail2']=(.2,.25)
        rumine(p,t,1.,1.0)
    o.append(clip(S,B,'Lie',8,64,lie)); return o
