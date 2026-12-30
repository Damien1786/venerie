import struct,json,io,numpy as np
from PIL import Image,ImageDraw
def load(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]; c={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(B,T,a['count']*c,o).reshape(-1,c).copy()
    p=j['meshes'][0]['primitives'][0]; A=p['attributes']
    return acc(A['POSITION']).astype(float),acc(A['NORMAL']).astype(float),acc(A['TEXCOORD_0']).astype(float),acc(p['indices']).astype(int).reshape(-1,3)
def splat(P,C,ax,W,H,s,ox,oy,depth):
    # nuage de points avec tampon de profondeur ; ax=(i,j) axes ecran ; s px/m
    im=np.full((H,W,3),205,np.uint8); z=np.full((H,W),-1e9)
    x=(ox+P[:,ax[0]]*s).astype(int); y=(oy-P[:,ax[1]]*s).astype(int); o=np.argsort(depth)
    for dx in range(-1,2):
        for dy in range(-1,2):
            xx=np.clip(x+dx,0,W-1); yy=np.clip(y+dy,0,H-1); im[yy[o],xx[o]]=C[o]
    return im
def dense(P,N,UV,F,tex,n=600000,seed=1):
    r=np.random.default_rng(seed); a=P[F]; ar=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1); t=r.choice(len(F),n,p=ar/ar.sum()); u=r.random((n,2)); m=u.sum(1)>1; u[m]=1-u[m]; w=np.c_[1-u.sum(1),u]
    q=lambda X:(X[F[t]]*w[:,:,None]).sum(1)
    p,nn,uv=q(P),q(N),q(UV); T=np.asarray(tex.convert('RGB')); h,wd=T.shape[:2]; c=T[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*wd).astype(int),0,wd-1)]
    return p,nn,c
def grid(im,s,ox,oy,step=.1):
    I=Image.fromarray(im); d=ImageDraw.Draw(I); W,H=I.size
    k=int(-ox/s/step)
    for i in range(-30,40):
        x=ox+i*step*s; y=oy-i*step*s
        if 0<x<W: d.line([(x,0),(x,H)],fill=(90,90,200) if i%5==0 else (170,175,195)); d.text((x+1,1),f'{i*step:.1f}',fill=(0,0,0))
        if 0<y<H: d.line([(0,y),(W,y)],fill=(90,90,200) if i%5==0 else (170,175,195)); d.text((1,y-10),f'{i*step:.1f}',fill=(0,0,0))
    return I
def normals(P,F,key=None):
    # normales lissees, sommets soudes par position
    k=np.round(P*2e4).astype(int); _,inv=np.unique(k,axis=0,return_inverse=True); inv=inv.ravel(); a=P[F]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); N=np.zeros((inv.max()+1,3))
    for c in range(3): np.add.at(N,inv[F[:,c]],n)
    N=N[inv]; return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def saveglb(path,P,N,U,F,img=None,J=None,W=None,bones=None,anims=None,mime='image/jpeg',rough=0.85):
    buf=bytearray(); bv=[]; ac=[]
    def add(a,ty,ct,tgt=None,norm=False,mm=False):
        while len(buf)%4: buf.append(0)
        o=len(buf); buf.extend(a.tobytes()); v={'buffer':0,'byteOffset':o,'byteLength':a.nbytes}
        if tgt: v['target']=tgt
        bv.append(v); d={'bufferView':len(bv)-1,'componentType':ct,'count':len(a),'type':ty}
        if norm: d['normalized']=True
        if mm: d['min']=np.atleast_1d(a.min(0)).tolist(); d['max']=np.atleast_1d(a.max(0)).tolist()
        ac.append(d); return len(ac)-1
    at={'POSITION':add(P.astype('<f4'),'VEC3',5126,34962,mm=True)}
    n8=np.zeros((len(N),4),np.int8); n8[:,:3]=np.round(np.clip(N,-1,1)*127); 
    at['NORMAL']=add(N.astype('<f4'),'VEC3',5126,34962)
    at['TEXCOORD_0']=add(np.round(np.clip(U,0,1)*65535).astype('<u2'),'VEC2',5123,34962,True)
    if J is not None:
        at['JOINTS_0']=add(J.astype(np.uint8),'VEC4',5121,34962); w=np.round(W*255).astype(int); w[:,0]+=255-w.sum(1); at['WEIGHTS_0']=add(w.astype(np.uint8),'VEC4',5121,34962,True)
    ix=add(F.reshape(-1).astype('<u2' if len(P)<65536 else '<u4'),'SCALAR',5123 if len(P)<65536 else 5125,34963)
    j={'asset':{'version':'2.0','generator':'tools/betail'},'scene':0}
    mat={'name':'robe','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':rough}}
    if img is not None:
        while len(buf)%4: buf.append(0)
        o=len(buf); buf.extend(img); bv.append({'buffer':0,'byteOffset':o,'byteLength':len(img)}); j['images']=[{'bufferView':len(bv)-1,'mimeType':mime}]; j['textures']=[{'source':0}]; mat['pbrMetallicRoughness']['baseColorTexture']={'index':0}
    j['materials']=[mat]; j['meshes']=[{'primitives':[{'attributes':at,'indices':ix,'material':0}]}]
    if bones is None: j['nodes']=[{'mesh':0}]; j['scenes']=[{'nodes':[0]}]
    else:
        nm=[b[0] for b in bones]; nd=[]
        for b in bones:
            p=np.array(b[2])-(np.array(bones[nm.index(b[1])][2]) if b[1] else 0); nd.append({'name':b[0],'translation':[round(float(x),5) for x in p]})
        for i,b in enumerate(bones):
            if b[1]: nd[nm.index(b[1])].setdefault('children',[]).append(i)
        I=np.tile(np.eye(4,dtype='<f4'),(len(bones),1,1))
        for i,b in enumerate(bones): I[i,3,:3]=-np.array(b[2])
        ib=add(I.reshape(len(bones),16).astype('<f4'),'MAT4',5126); r=[i for i,b in enumerate(bones) if not b[1]]
        nd.append({'mesh':0,'skin':0,'name':'corps'}); j['nodes']=nd; j['skins']=[{'joints':list(range(len(bones))),'inverseBindMatrices':ib,'skeleton':r[0]}]; j['scenes']=[{'nodes':r+[len(nd)-1]}]
        if anims:
            j['animations']=[]
            for name,t,tr in anims:   # tr : {(os,'rotation'|'translation'): tableau}
                ti=add(np.asarray(t,'<f4'),'SCALAR',5126,mm=True); A={'name':name,'channels':[],'samplers':[]}
                for (bn,pa),v in tr.items():
                    if pa=='rotation': q=add(np.round(np.clip(v,-1,1)*32767).astype('<i2'),'VEC4',5122,None,True)
                    else: q=add(np.asarray(v,'<f4'),'VEC3',5126)
                    A['samplers'].append({'input':ti,'output':q,'interpolation':'LINEAR'}); A['channels'].append({'sampler':len(A['samplers'])-1,'target':{'node':nm.index(bn),'path':pa}})
                j['animations'].append(A)
    while len(buf)%4: buf.append(0)
    j.update(buffers=[{'byteLength':len(buf)}],bufferViews=bv,accessors=ac); js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
    open(path,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(buf))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(buf))+b'BIN\0'+bytes(buf))
ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def src(f):   # le modele d'origine, sans les disques de coupe (UV reduites a un point) : une seule peau fermee
    P,N,U,F=load(f); e1=U[F[:,1]]-U[F[:,0]]; e2=U[F[:,2]]-U[F[:,0]]; F=F[np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])>1e-9]
    k=np.unique(F); m=np.full(len(P),-1); m[k]=np.arange(len(k)); return P[k],U[k],m[F]
