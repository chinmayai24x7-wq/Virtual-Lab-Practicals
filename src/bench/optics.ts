import { imageAt, parallax as physicsParallax, screenImage, type Bench } from '../sim/physics/optics'

export interface ThinImage { v: number; m: number; real: boolean; erect: boolean; x: number }
/** Thin-lens/mirror bench helper retained for runtime compatibility; physics engine is the source of truth. */
export function thinImage(objX: number, opX: number, f: number, mirror = false): ThinImage | null {
  if (!Number.isFinite(f) || f === 0 || opX <= objX) return null
  const objectId='object', opticId='optic'
  const type=mirror?(f>0?'concave-mirror':'convex-mirror'):(f>0?'convex-lens':'concave-lens')
  const params:Record<string,number>=mirror?{radius:2*Math.abs(f)}:{focalLength:f}
  const b:Bench={elements:[
    {id:objectId,type:'object-pin',x:objX,y:.01,params:{height:.01,aperture:.001}},
    {id:opticId,type,x:opX,y:0,params},
  ]}
  const im=imageAt(b,objectId); if(!im)return null
  return {v:mirror?opX-im.x:im.x-opX,m:im.magnification,real:im.real,erect:im.erect,x:im.x}
}

export interface ScreenView { blur_mm: number; size_mm: number; brightness: number; real: boolean; erect: boolean; imageX: number }
/** Screen observables adapted from the same traced engine used in the physics lab. */
export function screenView(objX: number, objH: number, opX: number, f: number, screenX: number, aperture: number, lens = true): ScreenView | null {
  const image=thinImage(objX,opX,f,!lens); if(!image)return null
  const b:Bench={elements:[
    {id:'object',type:'object-pin',x:objX,y:objH,params:{height:objH,aperture}},
    {id:'optic',type:lens?(f>0?'convex-lens':'concave-lens'):(f>0?'concave-mirror':'convex-mirror'),x:opX,y:0,params:lens?{focalLength:f,aperture}:{radius:2*Math.abs(f),aperture}},
    {id:'screen',type:'screen',x:screenX,y:0,params:{}},
  ]}
  const result=screenImage(b,'object','screen')
  return {blur_mm:result.blurRadius_mm,size_mm:result.size_mm,brightness:result.brightness,real:image.real,erect:image.erect,imageX:image.x}
}

/** Retained scalar API; computes the pin separation through the engine's parallax model. */
export const parallaxMm = (eyeShift_mm: number, pinX: number, imageX: number, eyeDist = 0.6) => {
  if(!Number.isFinite(eyeDist)||eyeDist<=0||pinX===imageX)return 0
  const opticX=Math.max(.01,imageX/2), v=imageX-opticX, u=opticX
  const focal=v!==0?1/(1/u+1/v):.1
  const b:Bench={elements:[{id:'o',type:'object-pin',x:0,y:.01,params:{height:.01,aperture:.001}},{id:'l',type:'convex-lens',x:opticX,y:0,params:{focalLength:focal}}]}
  // The engine returns zero at coincidence; preserve the runtime's configurable eye distance scale.
  return physicsParallax(b,'o',pinX,eyeShift_mm)*(.6/eyeDist)
}
