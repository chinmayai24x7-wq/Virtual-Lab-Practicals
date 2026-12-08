import { describe, expect, it } from 'vitest'
import {
  imageAt, parallax, screenImage, solveCircuit, stringFundamental, electromagnetForceFrequency,
  traceRays, resonanceAmplitude, vernierReading, screwGaugeReading,
  travellingMicroscopeReading, seededUnknowns, meterDisplay,
  type Bench, type Circuit, type Part,
} from '../../../src/sim/physics'

const p = (id: string, type: Part['type'], params: Record<string, number> = {}): Part => ({ id, type, params })
const t = (part: string, pin: string) => ({ part, pin })
const circuit = (parts: Part[], wires: Circuit['wires']): Circuit => ({ parts, wires })
const optic = (id: string, type: string, x: number, y = 0, params: Record<string, number> = {}) => ({ id, type, x, y, params })

describe('DC circuit solver', () => {
  it('solves series and parallel networks by nodal analysis', () => {
    const series = circuit([p('src','cell',{emf:12,internalResistance:0}),p('r1','resistor',{resistance:4}),p('r2','resistor',{resistance:8})],[
      [t('src','+'),t('r1','+')],[t('r1','-'),t('r2','+')],[t('r2','-'),t('src','-')],
    ])
    expect(solveCircuit(series).current('r1')).toBeCloseTo(1, 7)
    expect(solveCircuit(series).voltage('r2')).toBeCloseTo(8, 7)
    const parallel = circuit([p('src','cell',{emf:12,internalResistance:0}),p('a','resistor',{R:6}),p('b','resistor',{R:3})],[
      [t('src','+'),t('a','+')],[t('src','+'),t('b','+')],[t('src','-'),t('a','-')],[t('src','-'),t('b','-')],
    ])
    expect(solveCircuit(parallel).current('a')).toBeCloseTo(2, 7)
    expect(solveCircuit(parallel).current('b')).toBeCloseTo(4, 7)
  })

  it('finds Wheatstone balance and potentiometer null without branch current', () => {
    const parts=[p('s','cell',{emf:2,internalResistance:0}),p('p','resistor',{R:100}),p('q','resistor',{R:200}),p('r','resistor',{R:150}),p('x','resistor',{R:300}),p('g','galvanometer',{resistance:100})]
    const wires: Circuit['wires']=[
      [t('s','+'),t('p','+')],[t('p','-'),t('q','+')],[t('q','-'),t('s','-')],
      [t('s','+'),t('r','+')],[t('r','-'),t('x','+')],[t('x','-'),t('s','-')],
      [t('p','-'),t('g','+')],[t('g','-'),t('r','-')],
    ]
    expect(solveCircuit({parts,wires}).current('g')).toBeCloseTo(0, 8)
    const pot= circuit([p('src','cell',{emf:2}),p('track','wire-on-scale',{resistancePerMeter:10,length:1,jockeyPosition:.5}),p('r1','resistor',{R:10}),p('r2','resistor',{R:10}),p('galv','galvanometer',{R:1000})],[
      [t('src','+'),t('track','+')],[t('track','-'),t('src','-')],[t('src','+'),t('r1','+')],[t('r1','-'),t('r2','+')],[t('r2','-'),t('src','-')],
      [t('galv','+'),t('track','jockey')],[t('galv','-'),t('r1','-')],
    ])
    expect(Math.abs(solveCircuit(pot).current('galv'))).toBeLessThan(1e-9)
  })

  it('models diode knees, open keys, shorts, polarity and finite outputs', () => {
    const diodeAt = (emf:number, material:'Si'|'Ge') => solveCircuit(circuit([
      p('v','cell',{emf,internalResistance:0}),p('d','diode',{material:material==='Si'?1:0, saturationCurrent:material==='Si'?1e-12:1e-8,seriesResistance:10}),p('r','resistor',{R:100}),
    ],[[t('v','+'),t('d','+')],[t('d','-'),t('r','+')],[t('r','-'),t('v','-')]]))
    expect(diodeAt(.65,'Si').current('d')).toBeGreaterThan(1e-5)
    expect(diodeAt(.2,'Ge').current('d')).toBeGreaterThan(1e-5)
    const open=solveCircuit(circuit([p('v','cell',{emf:5}),p('k','key',{closed:0}),p('r','resistor',{R:10})],[[t('v','+'),t('k','+')],[t('k','-'),t('r','+')],[t('r','-'),t('v','-')]]))
    expect(open.reason).toBe('open'); expect(Math.abs(open.current('r'))).toBeLessThan(1e-9)
    const short=solveCircuit(circuit([p('v','cell',{emf:5,internalResistance:0}),p('r','resistor',{R:0})],[[t('v','+'),t('r','+')],[t('r','-'),t('v','-')]]))
    expect(short.reason).toBe('short')
    const reversed=solveCircuit(circuit([p('v','cell',{emf:-2}),p('a','ammeter')],[[t('v','+'),t('a','+')],[t('a','-'),t('v','-')]]))
    expect(reversed.reason).toBe('reversed-meter')
    for(const value of [open.current('r'),short.current('r'),reversed.voltage('a')]) expect(Number.isFinite(value)).toBe(true)
  })

  it('keeps ordinary 20-part solves below one millisecond after warmup', () => {
    const parts=[p('v','cell',{emf:5,internalResistance:.1}),...Array.from({length:20},(_,i)=>p(`r${i}`,'resistor',{R:100+i}))]
    const wires: Circuit['wires']=[]
    for(let i=0;i<20;i++) wires.push([t(i?'r'+(i-1):'v',i?' -':'+' ).part, ''] as never)
    const c: Circuit={parts,wires:[]}
    for(let i=0;i<20;i++) c.wires.push([t(i===0?'v':`r${i-1}`,i===0?'+':'-'),t(`r${i}`,'+')])
    c.wires.push([t('r19','-'),t('v','-')]); solveCircuit(c)
    const start=performance.now(); for(let i=0;i<30;i++) solveCircuit(c)
    expect((performance.now()-start)/30).toBeLessThan(1)
  })

  it('converts a galvanometer to a 3 V voltmeter with a series multiplier', () => {
    const c=circuit([p('s','cell',{emf:3}),p('g','galvanometer',{resistance:100}),p('multiplier','resistor',{R:4900})],[
      [t('s','+'),t('g','+')],[t('g','-'),t('multiplier','+')],[t('multiplier','-'),t('s','-')],
    ])
    expect(solveCircuit(c).current('g')).toBeCloseTo(.0006,7)
    expect(solveCircuit(c).voltage('g')+solveCircuit(c).voltage('multiplier')).toBeCloseTo(3,5)
  })
})

describe('geometric optics', () => {
  it('matches the thin lensmaker focal length for paraxial biconvex rays at several object distances', () => {
    for (const u of [-.15, -.2, -.3]) {
      const bench: Bench = {elements:[optic('o','object-pin',0,.001),optic('l','convex-lens',-u,0,{R1:.1,R2:-.1,n:1.5,aperture:.01})]}
      const im=imageAt(bench,'o')!
      expect(1 / (im.x - (-u)) - 1 / u).toBeCloseTo(10, 1)
    }
  })

  it('uses focalLength when radii are omitted and preserves image magnification', () => {
    const b: Bench={elements:[optic('o','object-pin',0,.02),optic('l','convex-lens',.3,0,{focalLength:.15,n:1.5})]}
    const im=imageAt(b,'o')!
    expect(im.x).toBeCloseTo(.3 + 1/(1/.15 - 1/.3),2)
    expect(im.magnification).toBeCloseTo(-1,1)
  })

  it('forms erect virtual images with concave lenses and convex mirrors', () => {
    const lens: Bench={elements:[optic('o','object-pin',0,.02),optic('l','concave-lens',.3,0,{focalLength:-.15})]}
    const mirror: Bench={elements:[optic('o','object-pin',0,.02),optic('m','convex-mirror',.3,0,{radius:.3})]}
    expect(imageAt(lens,'o')?.real).toBe(false)
    expect(imageAt(lens,'o')?.magnification).toBeGreaterThan(0)
    expect(imageAt(mirror,'o')?.real).toBe(false)
    expect(imageAt(mirror,'o')?.magnification).toBeGreaterThan(0)
  })

  it('uses image height for screen size and blur only for defocus', () => {
    const b: Bench={elements:[optic('o','object-pin',0,.02,{height:.02,aperture:.01}),optic('l','convex-lens',.3,0,{focalLength:.15}),optic('s','screen',.6)]}
    const sharp=screenImage(b,'o','s')
    expect(sharp.blurRadius_mm).toBeLessThan(.1)
    expect(sharp.size_mm).toBeCloseTo(20,0)
    b.elements.find(e=>e.id==='s')!.x=.5
    expect(screenImage(b,'o','s').blurRadius_mm).toBeGreaterThan(sharp.blurRadius_mm)
    expect(Math.abs(parallax(b,'o',imageAt(b,'o')!.x,.1))).toBeLessThan(1e-6)
  })
  it('traces paraxial rays through a thick convex lens and locates its image', () => {
    const bench: Bench={elements:[optic('o','object-pin',0,0.01),optic('l','convex-lens',.3,0,{R1:.2,R2:-.2,thickness:.01,n:1.5}),optic('screen','screen',.9)]}
    const im=imageAt(bench,'o')!
    expect(Math.abs(im.x-.9)).toBeLessThan(.009)
    expect(im.real).toBe(true); expect(im.erect).toBe(false)
    expect(traceRays(bench,'o',7).length).toBe(7)
    expect(screenImage(bench,'o','screen').blurRadius_mm).toBeLessThan(1)
  })

  it('forms a real concave-mirror image and gives parallax null at image plane', () => {
    const bench: Bench={elements:[optic('o','object-pin',0,.02),optic('m','concave-mirror',.4,0,{radius:.4})]}
    const im=imageAt(bench,'o')!
    expect(im.real).toBe(true)
    expect(im.x).toBeGreaterThan(-.1); expect(im.x).toBeLessThan(.1)
    expect(Math.abs(parallax(bench,'o',im.x,.1))).toBeLessThan(1e-6)
  })

  it('traces prism deviation with a minimum consistent with the refractive-index relation', () => {
    const ds=[35,40,45,50,55,60,65].map(i=>{
      const bench:Bench={elements:[optic('o','object-pin',0),optic('p','prism',1,0,{apexAngle:60,n:1.5,incidenceAngleDeg:i}),optic('s','screen',2)]}
      const points=traceRays(bench,'o',1)[0].points, last=points.at(-1)!
      return Math.atan2(last[1]-points.at(-2)![1],last[0]-points.at(-2)![0])*180/Math.PI
    })
    const min=Math.min(...ds)
    expect(min).toBeGreaterThan(35); expect(min).toBeLessThan(39)
    expect(Math.sin((60+min)*Math.PI/360)/Math.sin(Math.PI/6)).toBeCloseTo(1.5,1)
  })

  it('refracts through a slab and a water layer with apparent depth', () => {
    const b:Bench={elements:[optic('o','object-pin',0,-.04),optic('slab','glass-slab',.2,0,{thickness:.02,n:1.5}),optic('water','water-layer',.4,0,{thickness:.03,n:1.33}),optic('scr','screen',.8)]}
    const im=imageAt(b,'o')!
    expect(im.x).not.toBeCloseTo(0,4)
    expect(traceRays(b,'o',11).every(ray=>ray.points.length>2)).toBe(true)
  })
})

describe('meters, waves, instruments and seeded unknowns', () => {
  it('computes sonometer fundamental and resonance response', () => {
    expect(stringFundamental(1,9.8,.001)).toBeCloseTo(49.5,0)
    expect(resonanceAmplitude(50,50,20)).toBeCloseTo(20,5)
    expect(resonanceAmplitude(10,50,20)).toBeLessThan(1.1)
    expect(electromagnetForceFrequency(50)).toBe(100)
  })
  it('reads vernier, screw gauge, and travelling microscope with zero error/backlash', () => {
    expect(vernierReading(4.001,.001,0)).toEqual({msr:4,vsd:1})
    expect(screwGaugeReading(2.35,.5,50,1)).toEqual({psr:2,hsr:34})
    expect(travellingMicroscopeReading(4.555,.05,50,.002,.001)).toBeCloseTo(4.558,3)
    expect(meterDisplay(p('vm','voltmeter',{digital:1,decimals:2,resolution:.01,zeroError:.02}),1.234,1).digits).toBe('1.25')
    expect(meterDisplay(p('g','galvanometer',{range:.003,divisions:30}),.003,.6).needleDeg).toBeGreaterThan(27)
  })
  it('produces reproducible realistic exam unknowns and never NaN', () => {
    expect(seededUnknowns(42)).toEqual(seededUnknowns(42))
    for(const x of Object.values(seededUnknowns(0))) expect(Number.isFinite(x)).toBe(true)
    expect(stringFundamental(-1,1,1)).toBe(0)
  })
})
