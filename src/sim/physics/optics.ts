/** Two-dimensional geometric optics in the bench x-y plane. Distances are metres. */
export type OpticElement={id:string;type:'convex-lens'|'concave-lens'|'concave-mirror'|'convex-mirror'|'plane-mirror'|'prism'|'glass-slab'|'water-layer'|'screen'|'object-pin'|'needle'|'candle'|string;x:number;y?:number;rotDeg?:number;params:Record<string,number>}
export type Bench={elements:OpticElement[];wavelength_nm?:number}
type Ray={x:number;y:number;dx:number;dy:number; points:[number,number][];alive:boolean; n:number}
const finite=(x:number|undefined,d=0)=>typeof x==='number'&&Number.isFinite(x)?x:d
const rad=(d:number)=>d*Math.PI/180
const norm=(x:number,y:number)=>{const l=Math.hypot(x,y)||1;return [x/l,y/l] as const}
const get=(b:Bench,id:string)=>b.elements.find(e=>e.id===id)
function cauchy(e:OpticElement,b:Bench):number{
  const l=(b.wavelength_nm??589)/1000, a=finite(e.params.n,1.5), B=finite(e.params.cauchyB,0)
  return Math.max(1,a+B/(l*l))
}
function snell(ray:Ray,nx:number,ny:number,n1:number,n2:number):boolean{
  let [ux,uy]=norm(ray.dx,ray.dy),[ax,ay]=norm(nx,ny)
  let cosi=-(ux*ax+uy*ay)
  if(cosi<0){ax=-ax;ay=-ay;cosi=-cosi}
  const eta=n1/n2,k=1-eta*eta*(1-cosi*cosi)
  if(k<0)return false
  const [dx,dy]=norm(eta*ux+(eta*cosi-Math.sqrt(k))*ax,eta*uy+(eta*cosi-Math.sqrt(k))*ay)
  ray.dx=dx;ray.dy=dy;ray.n=n2;return true
}
function intersectPlane(ray:Ray,x:number,y:number,angle:number):number|null{
  const nx=Math.cos(angle),ny=Math.sin(angle),den=ray.dx*nx+ray.dy*ny
  if(Math.abs(den)<1e-10)return null
  const t=((x-ray.x)*nx+(y-ray.y)*ny)/den
  return t>=-1e-8?Math.max(0,t):null
}
function crossSurface(ray:Ray,e:OpticElement,b:Bench,x:number,y:number,curvature:number,n1:number,n2:number){
  const angle=rad(finite(e.rotDeg)),planeT=intersectPlane(ray,x,y,angle);if(planeT===null)return
  let t=planeT
  if(curvature){
    // Intersect the ray with the actual spherical surface, selecting the vertex-side root.
    const cx=x+curvature*Math.cos(angle),cy=y+curvature*Math.sin(angle),ox=ray.x-cx,oy=ray.y-cy
    const bq=2*(ox*ray.dx+oy*ray.dy),cq=ox*ox+oy*oy-curvature*curvature,disc=bq*bq-4*cq
    if(disc<0)return
    const root=Math.sqrt(disc),candidates=[(-bq-root)/2,(-bq+root)/2].filter(v=>v>=-1e-8).map(v=>Math.max(0,v))
    if(!candidates.length)return
    t=candidates.reduce((a,c)=>Math.abs(c-planeT)<Math.abs(a-planeT)?c:a)
  }
  const hx=ray.x+t*ray.dx,hy=ray.y+t*ray.dy
  const aperture=Math.abs(finite(e.params.aperture,.1))/2
  if(Math.abs((hx-x)*-Math.sin(angle)+(hy-y)*Math.cos(angle))>aperture)return
  ray.x=hx;ray.y=hy;ray.points.push([hx,hy])
  if(curvature){const cx=x+curvature*Math.cos(angle),cy=y+curvature*Math.sin(angle);const [nx,ny]=norm(hx-cx,hy-cy);if(!snell(ray,nx,ny,n1,n2)){ray.alive=false;return}}
  else if(!snell(ray,Math.cos(angle),Math.sin(angle),n1,n2))ray.alive=false
}
function reflect(ray:Ray,e:OpticElement,x:number,y:number,radius:number){
  const angle=rad(finite(e.rotDeg)),t=intersectPlane(ray,x,y,angle);if(t===null)return
  const hx=ray.x+t*ray.dx,hy=ray.y+t*ray.dy
  ray.x=hx;ray.y=hy;ray.points.push([hx,hy])
  let nx=Math.cos(angle),ny=Math.sin(angle)
  if(radius){const cx=x-radius*nx,cy=y-radius*ny;[nx,ny]=norm(hx-cx,hy-cy)}
  const d=ray.dx*nx+ray.dy*ny;ray.dx-=2*d*nx;ray.dy-=2*d*ny
}
function traceOne(b:Bench,o:OpticElement,slope:number):Ray{
  const elements=b.elements.filter(e=>e.id!==o.id&&e.x>=o.x).sort((a,c)=>a.x-c.x)
  // Rays start at the object point and are aimed across the first optic's aperture.
  // Treat the bundle argument as a normalized pupil coordinate, not an angle.
  const firstLens=elements.find(e=>e.type==='convex-lens'||e.type==='concave-lens')
  const pupil=firstLens?(finite(firstLens.y)+slope*finite(firstLens.params.aperture,.1)-finite(o.y)):slope
  const dxToPupil=firstLens?Math.max(1e-6,firstLens.x-o.x):1
  const ray:Ray={x:o.x,y:finite(o.y),dx:1,dy:firstLens?pupil/dxToPupil:slope,points:[[o.x,finite(o.y)]],alive:true,n:1}
  for(const e of elements){if(!ray.alive)break
    const angle=rad(finite(e.rotDeg)),n=cauchy(e,b),thick=Math.max(0,finite(e.params.thickness))
    if(e.type==='screen'){
      const t=intersectPlane(ray,e.x,finite(e.y),angle)
      if(t!==null){ray.x+=t*ray.dx;ray.y+=t*ray.dy;ray.points.push([ray.x,ray.y])}
      break
    }else if(e.type==='convex-lens'||e.type==='concave-lens'){
      const rDefault=finite(e.params.radius,.1)
      const hasFocal=Number.isFinite(e.params.focalLength)&&e.params.focalLength!==0
      const r1=finite(e.params.R1,hasFocal?2*e.params.focalLength*(n-1):rDefault)
      const r2=finite(e.params.R2,hasFocal?-2*e.params.focalLength*(n-1):-rDefault)
      // Lensmaker power, including the usual thick-lens correction. A supplied
      // focalLength is authoritative; otherwise derive it from signed radii.
      const derivedPower=(n-1)*(1/r1-1/r2)
      const f=finite(e.params.focalLength,1/derivedPower)
      const t=intersectPlane(ray,e.x,finite(e.y),angle)
      if(t!==null){ray.x+=t*ray.dx;ray.y+=t*ray.dy;ray.points.push([ray.x,ray.y]);ray.dy-=((ray.y-finite(e.y))/f)*ray.dx}
    }else if(e.type==='glass-slab'||e.type==='water-layer'){
      crossSurface(ray,e,b,e.x,middleY(e),0,1,n)
      if(ray.alive)crossSurface(ray,e,b,e.x+thick*Math.cos(angle),finite(e.y)+thick*Math.sin(angle),0,n,1)
    }else if(e.type==='plane-mirror'||e.type==='concave-mirror'||e.type==='convex-mirror'){
      const r=e.type==='plane-mirror'?0:finite(e.params.radius,finite(e.params.R,0))*(e.type==='convex-mirror'?-1:1)
      reflect(ray,e,e.x,finite(e.y),r)
    }else if(e.type==='prism'){
      const A=rad(Math.max(1,finite(e.params.apexAngle,60)))
      const defaultIncidence=Math.asin(Math.max(-1,Math.min(1,ray.dx*Math.sin(angle)-ray.dy*Math.cos(angle))))*180/Math.PI
      const i=rad(finite(e.params.incidenceAngleDeg,defaultIncidence))+Math.atan2(ray.dy,ray.dx)
      const r1=Math.asin(Math.max(-1,Math.min(1,Math.sin(i)/n))),r2=A-r1,arg=n*Math.sin(r2)
      if(Math.abs(arg)>1){ray.alive=false;continue}
      const emergence=Math.asin(arg),dev=i+emergence-A
      ray.x=e.x;ray.y=finite(e.y);ray.points.push([ray.x,ray.y]);ray.dx=Math.cos(dev);ray.dy=Math.sin(dev)
    }
  }
  return ray
}
// local helper keeps slab surface positions readable
function middleY(e:OpticElement){return finite(e.y)}
export function traceRays(b:Bench,fromId:string,count=9):{points:[number,number][]}[]{
  const o=get(b,fromId);if(!o||!Number.isFinite(o.x)||!Number.isFinite(count)||count<1)return []
  const n=Math.floor(Math.min(201,count))
  const hasLens=b.elements.some(e=>e.id!==o.id&&(e.type==='convex-lens'||e.type==='concave-lens'))
  const pupil=Math.max(.0001,finite(o.params.aperture,.002))
  return Array.from({length:n},(_,i)=>traceOne(b,o,n===1?0:hasLens?i/(n-1)-.5:(i/(n-1)-.5)*pupil)).map(r=>({points:r.points}))
}
function intersections(b:Bench,o:OpticElement){
  const rays=Array.from({length:11},(_,i)=>traceOne(b,o,b.elements.some(e=>e.id!==o.id&&(e.type==='convex-lens'||e.type==='concave-lens'))?i/10-.5:(i/10-.5)*Math.max(.0001,finite(o.params.aperture,.002)))).filter(r=>r.alive&&r.points.length>1)
  const lines=rays.map(r=>{const slope=r.dy/r.dx;return {x:r.x,y:r.y,slope}}).filter(p=>Number.isFinite(p.slope)&&Math.abs(p.slope)>1e-9)
  if(lines.length<2)return null
  let sx=0,sy=0,weight=0
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
    const a=lines[i],c=lines[j],den=a.slope-c.slope;if(Math.abs(den)<1e-10)continue
    const x=(c.y-a.y+a.slope*a.x-c.slope*c.x)/den,y=a.y+a.slope*(x-a.x)
    sx+=x;sy+=y;weight++
  }
  return weight?{x:sx/weight,y:sy/weight}:null
}
export function imageAt(b:Bench,objectId:string):{x:number;y:number;magnification:number;real:boolean;erect:boolean}|null{
  const o=get(b,objectId);if(!o)return null
  const im=intersections(b,o);if(!im||!Number.isFinite(im.x)||!Number.isFinite(im.y))return null
  const dy=finite(o.y),mag=Math.abs(dy)>1e-8?im.y/dy:(im.x>o.x?-Math.abs(im.x-o.x):Math.abs(im.x-o.x))
  const optic=[...b.elements].filter(e=>e.id!==o.id&&e.x>=o.x&&/lens|mirror/.test(e.type)).sort((a,c)=>a.x-c.x).at(-1)
  const reflected=optic?.type.includes('mirror')??false
  const real=optic? (reflected?im.x<optic.x:im.x>optic.x):im.x>o.x
  return {x:im.x,y:im.y,magnification:mag,real,erect:mag>0}
}
export function screenImage(b:Bench,objectId:string,screenId:string):{blurRadius_mm:number;size_mm:number;brightness:number}{
  const o=get(b,objectId),screen=get(b,screenId);if(!o||!screen)return {blurRadius_mm:Infinity,size_mm:0,brightness:0}
  const rays=Array.from({length:21},(_,i)=>traceOne(b,o,i/20-.5)).filter(r=>r.alive)
  const hits=rays.map(r=>{if(Math.abs(r.dx)<1e-10)return NaN;const t=(screen.x-r.x)/r.dx;return r.y+t*r.dy}).filter(Number.isFinite)
  if(!hits.length)return {blurRadius_mm:Infinity,size_mm:0,brightness:0}
  const spread=(Math.max(...hits)-Math.min(...hits))*500
  const image=imageAt(b,objectId), height=Math.abs(finite(o.params.height,finite(o.y,.02))*(image?.magnification??0))*1000
  return {blurRadius_mm:spread/2,size_mm:height,brightness:1/(1+spread)}
}
export function parallax(b:Bench,objectId:string,pinX:number,eyeShift_mm:number):number{
  const im=imageAt(b,objectId);if(!im||!Number.isFinite(pinX)||!Number.isFinite(eyeShift_mm))return 0
  return eyeShift_mm*(pinX-im.x)/Math.max(.001,Math.abs(pinX-im.x)+1)
}
