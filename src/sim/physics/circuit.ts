/** Linear DC modified nodal analysis with piecewise-linear diode Newton updates. */
export type Terminal = { part: string; pin: string }
export type Part = { id: string; type: 'cell'|'battery-eliminator'|'resistor'|'resistance-box'|'rheostat'|'key'|'ammeter'|'milliammeter'|'voltmeter'|'galvanometer'|'diode'|'zener'|'wire-on-scale'|'jockey'|'potentiometer'|'bulb'|'ac-source'|'electromagnet'; params: Record<string, number> }
export type Circuit = { parts: Part[]; wires: [Terminal, Terminal][] }
export type CircuitSolution = { ok: boolean; reason?: 'open'|'short'|'reversed-meter'|'overrange'; current(id: string): number; voltage(id: string): number; heat_W(id: string): number }
type Branch = { part: Part; a: string; b: string; resistance: number; emf: number; current: number }
const finite = (x: number, fallback = 0) => Number.isFinite(x) ? x : fallback
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

function solveDense(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length
  for (let k=0;k<n;k++) {
    let pivot=k
    for(let i=k+1;i<n;i++) if(Math.abs(matrix[i][k])>Math.abs(matrix[pivot][k])) pivot=i
    if(Math.abs(matrix[pivot][k])<1e-24) return null
    ;[matrix[k],matrix[pivot]]=[matrix[pivot],matrix[k]]; [rhs[k],rhs[pivot]]=[rhs[pivot],rhs[k]]
    const d=matrix[k][k]; for(let j=k;j<n;j++) matrix[k][j]/=d; rhs[k]/=d
    for(let i=0;i<n;i++) if(i!==k){const f=matrix[i][k]; if(f===0) continue; for(let j=k;j<n;j++) matrix[i][j]-=f*matrix[k][j]; rhs[i]-=f*rhs[k]}
  }
  return rhs
}

function partResistance(p: Part): number {
  const q=p.params, type=p.type
  if(type==='cell'||type==='battery-eliminator'||type==='ac-source') return Math.max(1e-8,finite(q.internalResistance,0))
  if(type==='key') return q.closed || q.state ? 1e-5 : 1e15
  if(type==='voltmeter') return Math.max(1,finite(q.resistance,finite(q.internalResistance,1e6)))
  if(type==='ammeter'||type==='milliammeter') return Math.max(1e-5,finite(q.resistance,finite(q.internalResistance,.1)))
  if(type==='galvanometer') return Math.max(1e-5,finite(q.resistance,finite(q.internalResistance,100)))
  if(type==='rheostat') {const f=clamp(finite(q.position,.5),0,1);return Math.max(1e-8,finite(q.minResistance,0)+f*(finite(q.maxResistance,100)-finite(q.minResistance,0)))}
  if(type==='resistance-box') return Math.max(1e-8,finite(q.resistance,finite(q.value,0)))
  if(type==='wire-on-scale'||type==='potentiometer') return Math.max(1e-8,finite(q.resistancePerMeter,1)*Math.max(0,finite(q.length,finite(q.position,1))))
  if(type==='jockey') return Math.max(1e-8,finite(q.contactResistance,1e-4))
  if(type==='bulb') return Math.max(1e-8,finite(q.resistance,10)*(1+finite(q.temperatureCoefficient,.004)*(finite(q.temperatureC,20)-20)))
  if(type==='electromagnet') return Math.max(1e-8,finite(q.resistance,10))
  return Math.max(1e-8,finite(q.resistance,finite(q.R,10)))
}
function sourceVoltage(p: Part): number { return ['cell','battery-eliminator','ac-source'].includes(p.type) ? finite(p.params.emf,finite(p.params.voltage,0)) : 0 }

export function solveCircuit(circuit: Circuit): CircuitSolution {
  const parent=new Map<string,string>()
  const find=(x:string):string=>{const p=parent.get(x);if(!p){parent.set(x,x);return x} if(p===x)return x;const r=find(p);parent.set(x,r);return r}
  const union=(a:string,b:string)=>{const ra=find(a),rb=find(b);if(ra!==rb)parent.set(ra,rb)}
  const pin=(t:Terminal)=>`${t.part}:${t.pin}`
  for(const [a,b] of circuit.wires) union(pin(a),pin(b))
  const branches:Branch[]=[]
  for(const p of circuit.parts){
    const a=find(`${p.id}:+`),b=find(`${p.id}:-`)
    if(p.type==='jockey') continue
    if(p.type==='wire-on-scale'||p.type==='potentiometer'){
      const fraction=clamp(finite(p.params.jockeyPosition,finite(p.params.position,.5)),0,1)
      const total=partResistance(p),tap=`${p.id}:tap`,port=find(`${p.id}:jockey`),contact=Math.max(0,finite(p.params.contactResistance,1e-4))
      const left={...p,id:`${p.id}:left`},right={...p,id:`${p.id}:right`}
      branches.push({part:left,a,b:tap,resistance:Math.max(1e-8,total*fraction),emf:0,current:0})
      branches.push({part:right,a:tap,b,resistance:Math.max(1e-8,total*(1-fraction)),emf:0,current:0})
      if(contact>0)branches.push({part:{...p,id:`${p.id}:contact`},a:tap,b:port,resistance:contact,emf:0,current:0})
      else union(tap,port)
    }else{
      branches.push({part:p,a,b,resistance:partResistance(p)+(p.type==='cell'?Math.max(0,finite(p.params.internalResistance,0)):p.type==='battery-eliminator'?Math.max(0,finite(p.params.internalResistance,0)):0),emf:sourceVoltage(p),current:0})
    }
  }
  const roots=[...new Set(branches.flatMap(x=>[x.a,x.b]))]
  if(roots.length<2) return {ok:true,current:()=>0,voltage:()=>0,heat_W:()=>0}
  const nodeIndex=new Map(roots.map((r,i)=>[r,i])), ground=0, n=roots.length-1
  let potentials=new Array(roots.length).fill(0)
  // Newton iterations update each diode's local conductance and equivalent source.
  for(let iteration=0;iteration<100;iteration++){
    const matrix=Array.from({length:n},()=>new Array(n).fill(0)),rhs=new Array(n).fill(0)
    const add=(i:number,j:number,value:number)=>{if(i!==ground&&j!==ground)matrix[i-1][j-1]+=value}
    const addRhs=(i:number,v:number)=>{if(i!==ground)rhs[i-1]+=v}
    for(const b of branches){
      const i=nodeIndex.get(b.a)!,j=nodeIndex.get(b.b)!,q=b.part.params
      let g=1/Math.max(1e-8,Math.min(b.resistance,1e12)), e=b.emf
      if(b.part.type==='diode'||b.part.type==='zener'){
        const vd=potentials[i]-potentials[j], vt=Math.max(.005,finite(q.thermalVoltage,.02585)), is=Math.max(1e-30,finite(q.saturationCurrent,1e-12)), rs=Math.max(.01,finite(q.seriesResistance,1))
        let current=is*(Math.exp(clamp(vd/vt,-40,40))-1), slope=Math.max(is/vt*Math.exp(clamp(vd/vt,-40,40)),1e-10)
        if(b.part.type==='zener'&&vd < -Math.abs(finite(q.breakdownVoltage,5))){const vz=Math.abs(finite(q.breakdownVoltage,5));current=(vd+vz)/rs;slope=1/rs}
        g=1/(rs+1/slope); e=vd-current/g
      }
      add(i,i,g);add(j,j,g);add(i,j,-g);add(j,i,-g);addRhs(i,g*e);addRhs(j,-g*e)
    }
    // Gmin prevents floating-node singularities while retaining deterministic near-zero leakage.
    for(let i=1;i<roots.length;i++) matrix[i-1][i-1]+=1e-12
    const solved=solveDense(matrix,rhs); if(!solved) break
    const next=[0,...solved]; let delta=0
    const limitStep=branches.some(b=>b.part.type==='diode'||b.part.type==='zener')
    for(let i=1;i<next.length;i++){const change=next[i]-potentials[i],step=limitStep?clamp(change,-.1,.1):change;delta=Math.max(delta,Math.abs(step));potentials[i]+=step}
    for(const b of branches){const i=nodeIndex.get(b.a)!,j=nodeIndex.get(b.b)!,vd=potentials[i]-potentials[j]
      if(b.part.type==='diode'||b.part.type==='zener'){
        const q=b.part.params,vt=Math.max(.005,finite(q.thermalVoltage,.02585)),is=Math.max(1e-30,finite(q.saturationCurrent,1e-12)),rs=Math.max(.01,finite(q.seriesResistance,1))
        b.current=b.part.type==='zener'&&vd < -Math.abs(finite(q.breakdownVoltage,5))?(vd+Math.abs(finite(q.breakdownVoltage,5)))/rs:is*(Math.exp(clamp(vd/vt,-40,40))-1)
      } else b.current=(vd-b.emf)/Math.max(1e-8,Math.min(b.resistance,1e12))
    }
    if(delta<1e-10) break
  }
  const matches=(id:string)=>branches.filter(b=>b.part.id===id||b.part.id===`${id}:left`||b.part.id===`${id}:right`)
  const lookup=(id:string)=>matches(id)[0]
  const current=(id:string)=>finite(matches(id).reduce((sum,b)=>sum+b.current,0))
  const voltage=(id:string)=>{const found=matches(id);if(!found.length)return 0;const first=found.find(b=>b.part.id.endsWith(':left'))??found[0],last=found.find(b=>b.part.id.endsWith(':right'))??first;return finite(potentials[nodeIndex.get(first.a)!]-potentials[nodeIndex.get(last.b)!])}
  const hasSource=branches.some(b=>Math.abs(b.emf)>1e-12)
  // An open key is a topological break even though Gmin permits tiny leakage current.
  const source=branches.find(b=>Math.abs(b.emf)>1e-12)
  let closedPath=false
  if(source){const seen=new Set<string>([source.a]),queue=[source.a]
    while(queue.length){const node=queue.shift()!;if(node===source.b){closedPath=true;break}
      for(const branch of branches){if(branch===source||branch.resistance>=1e14)continue
        const next=branch.a===node?branch.b:branch.b===node?branch.a:null
        if(next&&!seen.has(next)){seen.add(next);queue.push(next)}
      }
    }
  }
  const short=branches.some(b=>Math.abs(b.current)>1e6)
  let reversed=false,overrange=false
  for(const b of branches){const type=b.part.type,q=b.part.params
    if(['ammeter','milliammeter','galvanometer','voltmeter'].includes(type)&&b.current < -1e-9) reversed=true
    if(type==='ammeter'||type==='milliammeter'||type==='galvanometer'||type==='voltmeter'){const range=Math.abs(finite(q.range,Infinity));if(Number.isFinite(range)&&Math.abs(b.current)>range)overrange=true}
  }
  const reason=short?'short':reversed?'reversed-meter':overrange?'overrange':hasSource&&!closedPath?'open':undefined
  return {ok:!reason,reason,current,voltage,heat_W:(id:string)=>finite(current(id)**2*Math.max(0,partResistance(lookup(id)?.part??{id,type:'resistor',params:{}})))}
}
