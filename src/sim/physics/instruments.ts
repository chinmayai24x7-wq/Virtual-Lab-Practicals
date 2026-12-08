const valid=(...xs:number[])=>xs.every(Number.isFinite)
/** Main-scale and vernier reading after additive zero correction. */
export function vernierReading(true_mm:number,lc_mm:number,zeroError_mm:number):{msr:number;vsd:number}{
  if(!valid(true_mm,lc_mm,zeroError_mm)||lc_mm<=0)return {msr:0,vsd:0}
  const value=true_mm+zeroError_mm,msr=Math.floor(value)
  return {msr,vsd:Math.max(0,Math.round((value-msr)/lc_mm))}
}
/** Pitch-scale and circular-scale reading; zero error is in circular divisions. */
export function screwGaugeReading(true_mm:number,pitch_mm:number,divisions:number,zeroError_div:number):{psr:number;hsr:number}{
  if(!valid(true_mm,pitch_mm,divisions,zeroError_div)||pitch_mm<=0||divisions<=0)return {psr:0,hsr:0}
  const lc=pitch_mm/divisions,value=true_mm-zeroError_div*lc,psr=Math.floor(value/pitch_mm)*pitch_mm
  return {psr,hsr:Math.round((value-psr)/lc)}
}
/** Microscope scale reading including zero correction and signed backlash correction. */
export function travellingMicroscopeReading(true_cm:number,mainDivision_cm:number,vernierDivisions:number,zeroError_cm=0,backlash_cm=0,direction=1):number{
  if(!valid(true_cm,mainDivision_cm,vernierDivisions,zeroError_cm,backlash_cm,direction)||mainDivision_cm<=0||vernierDivisions<=0)return 0
  const lc=mainDivision_cm/vernierDivisions,reading=true_cm+zeroError_cm+Math.sign(direction||1)*backlash_cm
  return Math.round(reading/lc)*lc
}
