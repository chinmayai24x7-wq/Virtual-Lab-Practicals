/** Fundamental frequency of a stretched string with fixed endpoints. */
export function stringFundamental(L_m:number,T_N:number,mu_kg_per_m:number):number{
  if(![L_m,T_N,mu_kg_per_m].every(Number.isFinite)||L_m<=0||T_N<=0||mu_kg_per_m<=0)return 0
  return Math.sqrt(T_N/mu_kg_per_m)/(2*L_m)
}
/** Steady-state displacement relative to static drive amplitude for a driven oscillator. */
export function resonanceAmplitude(fDrive:number,fNatural:number,Q:number):number{
  if(![fDrive,fNatural,Q].every(Number.isFinite)||fDrive<0||fNatural<=0||Q<=0)return 0
  const r=fDrive/fNatural
  return 1/Math.sqrt((1-r*r)**2+(r/Q)**2)
}
/** An AC electromagnet attracts a steel sonometer wire on both half cycles. */
export function electromagnetForceFrequency(supplyFrequencyHz:number):number{
  return Number.isFinite(supplyFrequencyHz)&&supplyFrequencyHz>0?2*supplyFrequencyHz:0
}
