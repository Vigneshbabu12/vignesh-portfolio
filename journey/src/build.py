"""Builds journey/img from the generated paintings in journey/src.
   Keys the flat magenta background, removes the pink fringe, cuts sprites, packs the atlas."""
import numpy as np, json, cv2
from PIL import Image

def key_magenta(path, everywhere=False):
    im=np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    R,G,B=im[...,0],im[...,1],im[...,2]
    m=np.minimum(R,B)-G
    a=1-np.clip((m-50)/(175-50),0,1)
    bg=np.array([252,2,251],np.float32); aa=np.clip(a,1e-3,1)[...,None]
    rgb=np.clip((im-(1-aa)*bg)/aa,0,255)
    # pull the alpha edge in by a pixel, then despill a 5px band along it
    hard=(a>0.5).astype(np.uint8)
    er=cv2.erode(hard,np.ones((3,3),np.uint8)).astype(np.float32)
    a=np.minimum(a,cv2.GaussianBlur(er,(0,0),0.8))
    band=np.ones_like(hard,bool) if everywhere else (cv2.erode(hard,np.ones((11,11),np.uint8))==0)
    mm=np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1]
    spill=np.clip(mm-4,0,255)*band
    rgb[...,0]-=spill*0.95; rgb[...,2]-=spill*0.95
    return Image.fromarray(np.dstack([np.clip(rgb,0,255),a*255]).astype(np.uint8),'RGBA')

def split_cols(img,n,pad=6):
    a=np.asarray(img)[...,3]>60; col=a.sum(0); xs=np.where(col>3)[0]; x0,x1=xs.min(),xs.max()
    sm=np.convolve(col.astype(np.float32),np.ones(9)/9,'same'); step=(x1-x0)/n; cuts=[]
    for i in range(1,n):
        c=int(x0+i*step); lo,hi=int(c-step*0.42),int(c+step*0.42); cuts.append(lo+int(np.argmin(sm[lo:hi])))
    edges=[x0]+cuts+[x1+1]; out=[]
    for i in range(n):
        seg=img.crop((edges[i],0,edges[i+1],img.height)); A=np.asarray(seg)[...,3]>60; ys,xx=np.where(A)
        out.append(seg.crop((max(0,xx.min()-pad),max(0,ys.min()-pad),min(seg.width,xx.max()+pad),min(seg.height,ys.max()+pad))))
    return out

def split_cc(img,min_area=900,pad=6):
    a=(np.asarray(img)[...,3]>40).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    n,lab,stats,_=cv2.connectedComponentsWithStats(a,8); boxes=[]
    for i in range(1,n):
        x,y,w,h,area=stats[i]
        if area>=min_area: boxes.append((max(0,x-pad),max(0,y-pad),min(img.width,x+w+pad),min(img.height,y+h+pad)))
    boxes.sort(); return [img.crop(b) for b in boxes]

def bleed(img,it=8):
    A=np.asarray(img).astype(np.float32); rgb=A[...,:3].copy(); al=(A[...,3]/255).copy()
    for _ in range(it):
        w=cv2.blur(al,(5,5)); bl=np.dstack([cv2.blur(rgb[...,c]*al,(5,5)) for c in range(3)])
        fill=np.where(w[...,None]>1e-4,bl/np.maximum(w[...,None],1e-4),rgb)
        rgb=np.where(al[...,None]>0.02,rgb,fill); al=np.maximum(al,(w>1e-4)*0.021)
    return Image.fromarray(np.dstack([np.clip(rgb,0,255),A[...,3]]).astype(np.uint8),'RGBA')

def india_flag(img):
    """Repaints the castle's pennant as the Indian tricolour, in the same spot above the main spire
       (so the ripple in journey.js, FLAG, still covers it). Coordinates are in the cropped castle."""
    A=np.asarray(img).astype(np.float32).copy()
    A[5:28,455:520,3]=0                                            # the old red pennant
    x0,y0,w,h,S=450,0,64,32,8                                      # work area, supersampled
    X,Y=np.meshgrid((np.arange(w*S)+.5)/S+x0,(np.arange(h*S)+.5)/S+y0)
    fx,fw,fy,fh=459.0,35.0,6.0,20.0
    u=(X-fx)/fw; v=(Y-fy-1.3*np.sin(u*5.0)*np.clip(u,0,1))/fh      # a gentle fold, pinned at the pole
    rgb=np.zeros(X.shape+(3,),np.float32); al=np.zeros(X.shape,np.float32)
    inside=(u>=0)&(u<=1)&(v>=0)&(v<=1)
    for i,c in enumerate([(238,136,48),(250,243,228),(52,136,74)]):   # saffron, white, green: gouache-muted
        m=inside&(np.floor(np.clip(v,0,.999)*3)==i); rgb[m]=c
    r=np.hypot((u-.5)*fw,(v-.5)*fh)
    rgb[inside&((np.abs(r-2.5)<.7)|(r<.75))]=(34,52,128)           # the chakra, as much as 6px allows
    rng=np.random.RandomState(4); n=cv2.resize(rng.rand(6,10).astype(np.float32),(w*S,h*S),interpolation=cv2.INTER_CUBIC)
    rgb*=(1+.08*np.cos(u*5.0+.7)+.07*(n-.5))[...,None]             # fold shading and a little brush variation
    al[inside]=1
    pole=(np.abs(X-457.6)<.75)&(Y>=3)&(Y<=30); rgb[pole]=(92,70,52); al[pole]=1
    ball=np.hypot(X-457.6,Y-2.6)<1.7; rgb[ball]=(204,162,76); al[ball]=1
    def down(a): return a.reshape(h,S,w,S,-1).mean((1,3))
    a=down(al[...,None])[...,0]; c=down(rgb*al[...,None])/np.maximum(a[...,None],1e-4)
    R=A[y0:y0+h,x0:x0+w]; ra=R[...,3:4]/255; aa=a[...,None]
    oa=aa+ra*(1-aa); R[...,:3]=np.where(oa>1e-4,(c*aa+R[...,:3]*ra*(1-aa))/np.maximum(oa,1e-4),R[...,:3]); R[...,3]=oa[...,0]*255
    return Image.fromarray(np.clip(A,0,255).astype(np.uint8),'RGBA')

trees=split_cols(key_magenta('src/trees1.png',True),6)
props=split_cc(Image.open('src/props.png').convert('RGBA'))
portal=key_magenta('src/portal.png',True); P=np.asarray(portal).copy()
white=((P[...,0]>235)&(P[...,1]>232)&(P[...,2]>215)&(P[...,3]>200)).astype(np.uint8)
n,lab,stats,_=cv2.connectedComponentsWithStats(white,8); big=1+int(np.argmax(stats[1:,4]))
door=cv2.dilate((lab==big).astype(np.uint8),np.ones((5,5),np.uint8)); soft=cv2.GaussianBlur(door.astype(np.float32),(0,0),2.2)
P[...,3]=(P[...,3]*(1-np.clip(soft*1.15,0,1))).astype(np.uint8); portal=Image.fromarray(P,'RGBA')
ys,xs=np.where(door>0); dbox=(xs.min(),ys.min(),xs.max(),ys.max()); bb=portal.getbbox(); portal=portal.crop(bb)
door_rel=[float((dbox[0]-bb[0])/portal.width),float((dbox[1]-bb[1])/portal.height),float((dbox[2]-bb[0])/portal.width),float((dbox[3]-bb[1])/portal.height)]
portal=portal.resize((int(portal.width*0.8),int(portal.height*0.8)),Image.LANCZOS)
names=['pine','spruce','oak','banyan','autumn','birch']; pnames=['bush','fern','boulder','stone','stone2','flowers','shrub','log']
sprites=[(n,t) for n,t in zip(names,trees)]+[(n,p) for n,p in zip(pnames,props)]+[('portal',portal)]
W=2048; x=y=4; rowh=0; place={}
for n,s in sorted(sprites,key=lambda t:-t[1].height):
    if x+s.width+4>W: x=4; y+=rowh+4; rowh=0
    place[n]=(x,y); x+=s.width+4; rowh=max(rowh,s.height)
H=1
while H<y+rowh+4: H*=2
atlas=Image.new('RGBA',(W,H),(0,0,0,0)); meta={}
for n,s in sprites:
    px,py=place[n]; atlas.paste(s,(px,py))
    meta[n]={'u0':px/W,'v0':py/H,'u1':(px+s.width)/W,'v1':(py+s.height)/H,'ar':s.width/s.height}
meta['portal']['door']=door_rel
bleed(atlas).save('img/atlas.webp',quality=90,alpha_quality=95,method=6,exact=True)
json.dump(meta,open('img/atlas.json','w'),indent=1)
for n,s in sprites:
    if n in ('pine','oak','autumn','spruce','banyan'): s.save(f'img/t-{n}.webp',quality=88,method=6)
for n in ['mountains','hills','castle']:
    k=key_magenta(f'src/{n}.png'); k=k.crop(k.getbbox())
    if n=='castle': k=india_flag(k)
    k.save(f'img/{n}.webp',quality=88,method=6)
Image.open('src/sky.png').convert('RGB').save('img/sky.jpg',quality=86)
Image.open('src/ground.png').convert('RGB').save('img/ground.jpg',quality=84)
print('built',len(meta),'sprites; atlas',(W,H))
