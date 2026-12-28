import json,math
from shapely.geometry import shape,box
from shapely.validation import make_valid
R=json.load(open("ruw.json")); K=json.load(open("klaar.json"))
D={"nl":(3.2,7.35,50.68,53.62,"vlak"),"europa":(-25,45,34,71.6,"mercator"),"wereld":(-180,180,-57,84,"vlak")}
uit={}
from shapely.geometry import Polygon
from shapely.affinity import translate
from shapely.ops import unary_union
def rond(g):  # knip wat over de datumgrens loopt
    uit=[]
    for pg in g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]:
        rs=[]
        for r in pg:
            q=[tuple(r[0][:2])]
            for a,b in (p[:2] for p in r[1:]):
                while a-q[-1][0]>180: a-=360
                while a-q[-1][0]<-180: a+=360
                q.append((a,b))
            rs.append(q)
        p=make_valid(Polygon(rs[0],rs[1:]))
        for d in(-360,0,360): uit.append(translate(p,d).intersection(box(-180,-90,180,90)))
    return unary_union(uit)
for k,(w,o,z,n,pr) in D.items():
    sx=1000/(o-w)
    if pr=="vlak":
        f=1/math.cos(math.radians(52.2 if k=="nl" else 35)); sy=sx*f; h=(n-z)*sy; Y=lambda la:(n-la)*sy
    else:
        m=lambda la: math.degrees(math.log(math.tan(math.pi/4+math.radians(la)/2))); sy=sx; h=(m(n)-m(z))*sx; Y=lambda la,m=m:(m(n)-m(la))*sx
    X=lambda lo:(lo-w)*sx
    def pad(ps,dicht):
        q=[(round(X(a),1),round(Y(b),1)) for a,b in (p[:2] for p in ps)]; r=[q[0]]
        for p in q[1:]:
            if p!=r[-1]: r.append(p)
        if len(r)<(4 if dicht else 2): return ""
        g=lambda v:("%.1f"%v).rstrip("0").rstrip(".")
        s="M"+g(r[0][0])+","+g(r[0][1])+"L"+" ".join(g(a)+","+g(b) for a,b in r[1:-1 if dicht else None]); return s+("Z" if dicht else "")
    b=box(w,z,o,n); land=rond(R[k]["land"]).intersection(b); gr=shape(R[k]["grens"]).intersection(b)
    L="".join(pad(r.coords,True) for g in getattr(land,"geoms",[land]) if g.geom_type=="Polygon" for r in [g.exterior,*g.interiors])
    G="".join(pad(l.coords,False) for l in getattr(gr,"geoms",[gr]) if l.geom_type=="LineString")
    uit[k]={"h":round(h,1),"west":w,"noord":n,"sx":round(sx,6),"sy":round(sy,6),"mercator":pr=="mercator","land":L,"grens":G}
    print(k,round(h),len(L),len(G)); 
    for p in K[k]: assert w<p[2]<o and z<p[1]<n,p
json.dump(uit,open("kaarten.json","w"),separators=(",",":"))
for k,v in uit.items():
    m=lambda la: math.degrees(math.log(math.tan(math.pi/4+math.radians(la)/2)))
    pts="".join(f'<circle cx="{(p[2]-v["west"])*v["sx"]:.1f}" cy="{((m(v["noord"])-m(p[1])) if v["mercator"] else v["noord"]-p[1])*v["sy"]:.1f}" r="4" fill="{["","green","orange","red"][p[3]]}"/><text x="{(p[2]-v["west"])*v["sx"]+5:.1f}" y="{((m(v["noord"])-m(p[1])) if v["mercator"] else v["noord"]-p[1])*v["sy"]:.1f}" font-size="10">{p[0]}</text>' for p in K[k])
    open(k+".html","w").write(f'<body style="margin:0;background:#bcd"><svg width="1400" viewBox="0 0 1000 {v["h"]}"><path d="{v["land"]}" fill="#f4f4ec" stroke="#889" stroke-width=".8" fill-rule="evenodd"/><path d="{v["grens"]}" fill="none" stroke="#bbc" stroke-width="1"/>{pts}</svg>')
