/** Stable seeded hidden values in ranges used by the PUC practicals. */
export function seededUnknowns(seed:number){
  let state=(seed>>>0)||0x6d2b79f5
  const random=()=>{state=(state+0x6d2b79f5)|0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
  return {resistivity:4.2e-7+random()*0.7e-7,focalLength:.10+random()*.20,figureOfMerit:1.8e-5+random()*.4e-5,refractiveIndex:1.49+random()*.05,waterIndex:1.32+random()*.02,galvanometerResistance:80+random()*40,wireResistancePerMeter:1+random()*4}
}
