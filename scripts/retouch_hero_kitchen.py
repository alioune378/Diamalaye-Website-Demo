# Hero kitchen retouch (Dec 5 2026, requested by the owner via Pape): removes the bottle, box and cup on the
# window sill, the hanging cord, the tool on the floor and the fridge sticker. The remodel itself is untouched.
# Input: media_src/kitchen/kitchen-remodel-finished.jpg  ->  /tmp/k_clean.jpg (copied to media_src/kitchen/kitchen-remodel-finished-retouched.jpg)
import cv2, numpy as np
full=cv2.imread('media_src/kitchen/kitchen-remodel-finished.jpg')
OX,OY=3300,1400
c=full[OY:OY+240, OX:OX+400].copy()
top=lambda x: 92+0.25*x
bot=lambda x: 138+0.27*x
# 1) glass: inpaint objects above the sill line
ref=np.median(c[2:32].astype(np.float32),axis=0)   # clean glass colour per column
dark=np.median(c[30:34].astype(np.float32),axis=0)
for x in range(36,304):
    yt=int(top(x))-1
    for y in range(34,yt):
        t=(y-34)/max(yt-34,1)
        c[y,x]=(ref[x]*(1-t)+dark[x]*t*0.9+ref[x]*0*t).clip(0,255)

# 2) sill: rebuild columns 40..352 from the clean strip at x 4..44, following the slope
src=c.copy()
for x in range(40,356):
    xs=4+((x-40)%40)
    dy=int(round(top(x)-top(xs)))
    y0=int(top(x))-4; y1=int(bot(x))+4
    for y in range(max(y0,0),min(y1,240)):
        ys=y-dy
        if 0<=ys<240: c[y,x]=src[ys,xs]
# soften the seam lines a bit
blur=cv2.GaussianBlur(c,(0,0),1.2)
band=np.zeros(c.shape[:2],np.uint8)
for x in range(38,356): cv2.line(band,(x,int(top(x))-6),(x,int(bot(x))+6),255,1)
c=np.where(band[...,None]>0,(0.5*c+0.5*blur).astype(np.uint8),c)
full[OY:OY+240, OX:OX+400]=c
# 3) small things: cord, floor tool, fridge sticker (tight masks)
m=np.zeros(full.shape[:2],np.uint8)
cv2.line(m,(3608,1595),(3572,2012),255,18)
cv2.ellipse(m,(3610,2032),(50,24),0,0,360,255,-1)
cv2.rectangle(m,(2424,966),(2494,1022),255,-1)
full=cv2.inpaint(full,m,6,cv2.INPAINT_TELEA)
# floor tool: copy clean floor from the left, feathered
f=full.astype(np.float32); x0,y0,x1,y1,dx,dy=3690,2110,3840,2235,-190,-12
a=np.zeros((y1-y0,x1-x0),np.float32); a[14:,14:]=1; a=cv2.GaussianBlur(a,(0,0),7)[...,None]
f[y0:y1,x0:x1]=f[y0:y1,x0:x1]*(1-a)+f[y0+dy:y1+dy,x0+dx:x1+dx]*a
full=f.clip(0,255).astype(np.uint8)
cv2.imwrite('/tmp/k_clean.jpg',full,[cv2.IMWRITE_JPEG_QUALITY,95])
orig=cv2.imread('media_src/kitchen/kitchen-remodel-finished.jpg')
x0,y0,x1,y1=3150,1300,3840,2260
cv2.imwrite('/tmp/c_sill.jpg',np.hstack([orig[y0:y1,x0:x1],full[y0:y1,x0:x1]]))
x0,y0,x1,y1=2300,880,2600,1080
cv2.imwrite('/tmp/c_fr.jpg',np.hstack([orig[y0:y1,x0:x1],full[y0:y1,x0:x1]]))
