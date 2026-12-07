/** Instrument faces drawn as SVG. They show a scale and a pointer; the student has to read the number. */
const INK = '#1F2A4D'

export function BuretteScale({ reading, liquid = '#B2398E' }: { reading: number; liquid?: string }) {
  const lo = reading - 1.5, hi = reading + 1.5, H = 220, y = (v: number) => 20 + ((v - lo) / (hi - lo)) * H
  const ticks: JSX.Element[] = []
  for (let k = Math.ceil(lo * 10); k <= Math.floor(hi * 10); k++) {
    const v = k / 10; const major = k % 10 === 0, mid = k % 5 === 0
    ticks.push(<g key={k}><line x1={major ? 60 : mid ? 70 : 78} x2={96} y1={y(v)} y2={y(v)} stroke={INK} strokeWidth={major ? 1.6 : 0.9} />{major && <text x={52} y={y(v) + 4} fontSize={13} textAnchor="end" fill={INK} fontFamily="IBM Plex Mono">{v}</text>}</g>)
  }
  const my = y(reading)
  return (
    <svg viewBox="0 0 200 260" width="100%" role="img" aria-label="Burette scale, zoomed">
      <rect x={96} y={20} width={50} height={H} fill="#F2F7F9" stroke="#8FA3B3" />
      <rect x={96} y={20} width={50} height={Math.max(0, my - 20)} fill={liquid} opacity={0.55} />
      <path d={`M96 ${my - 3} Q121 ${my + 7} 146 ${my - 3}`} fill="none" stroke={INK} strokeWidth={2.2} />
      {ticks}
    </svg>
  )
}

export function Ruler({ value, unit, windowCm = 12 }: { value: number; unit: 'm' | 'cm'; windowCm?: number }) {
  const cm = unit === 'm' ? value * 100 : value; const start = Math.floor(cm - windowCm / 2); const W = 300, px = W / windowCm
  const x = (v: number) => 8 + (v - start) * px; const ticks: JSX.Element[] = []
  for (let k = start * 10; k <= (start + windowCm) * 10; k++) {
    const v = k / 10; const major = k % 10 === 0, mid = k % 5 === 0
    ticks.push(<g key={k}><line x1={x(v)} x2={x(v)} y1={34} y2={major ? 58 : mid ? 50 : 44} stroke={INK} strokeWidth={major ? 1.4 : 0.8} />{major && <text x={x(v)} y={74} fontSize={12} textAnchor="middle" fill={INK} fontFamily="IBM Plex Mono">{v}</text>}</g>)
  }
  return (
    <svg viewBox="0 0 316 96" width="100%" role="img" aria-label="Scale in centimetres">
      <rect x={4} y={30} width={308} height={52} fill="#F6E7B8" stroke="#B9A35B" rx={3} />
      {ticks}
      <polygon points={`${x(cm) - 6},6 ${x(cm) + 6},6 ${x(cm)},30`} fill="#D83A3A" /><line x1={x(cm)} x2={x(cm)} y1={28} y2={82} stroke="#D83A3A" strokeWidth={0.9} opacity={0.7} />
      <text x={312} y={92} fontSize={10} textAnchor="end" fill={INK} opacity={0.7}>cm</text>
    </svg>
  )
}

const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]
export function Dial({ value, max, unit, minor, major, auto, center }: { value: number; max?: number; unit: string; minor?: number; major?: number; auto?: boolean; center?: boolean }) {
  const M = auto ? NICE.find(n => n >= value * 1.12) ?? 50 : max ?? 1
  const mi = minor ?? M / 50, ma = major ?? M / 5
  const a = (v: number) => Math.PI * (1 - v / M); const cx = 110, cy = 110, R = 90
  const pt = (v: number, r: number) => `${cx + r * Math.cos(a(v))},${cy - r * Math.sin(a(v))}`
  const ticks: JSX.Element[] = []; const n = Math.round(M / mi)
  for (let k = 0; k <= n; k++) {
    const v = k * mi; const isMajor = Math.abs(v / ma - Math.round(v / ma)) < 1e-6
    ticks.push(<g key={k}><line x1={pt(v, R).split(',')[0]} y1={pt(v, R).split(',')[1]} x2={pt(v, R - (isMajor ? 14 : 7)).split(',')[0]} y2={pt(v, R - (isMajor ? 14 : 7)).split(',')[1]} stroke={INK} strokeWidth={isMajor ? 1.6 : 0.8} />
      {isMajor && <text x={pt(v, R - 26).split(',')[0]} y={Number(pt(v, R - 26).split(',')[1]) + 4} fontSize={11} textAnchor="middle" fill={INK} fontFamily="IBM Plex Mono">{Number(v.toFixed(3))}</text>}</g>)
  }
  void center
  return (
    <svg viewBox="0 0 220 140" width="100%" role="img" aria-label={`Meter, ${unit}`}>
      <rect x={4} y={6} width={212} height={128} rx={10} fill="#F7F9FA" stroke="#8FA3B3" />
      <path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke={INK} strokeWidth={1.2} />
      {ticks}
      <line x1={cx} y1={cy} x2={pt(Math.min(value, M * 1.04), R - 8).split(',')[0]} y2={pt(Math.min(value, M * 1.04), R - 8).split(',')[1]} stroke="#D83A3A" strokeWidth={2} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill={INK} />
      <text x={cx} y={128} fontSize={12} textAnchor="middle" fill={INK} fontWeight={600}>{unit}{auto ? `  (0–${M})` : ''}</text>
    </svg>
  )
}

export function Vernier({ main, vdiv }: { main: number; vdiv: number }) {
  const LC = 0.001, S = 0.05, N = 50, X = main + vdiv * LC
  const lo = main - 0.12, span = N * 0.049 + 0.3, W = 520, px = W / span, x = (v: number) => 6 + (v - lo) * px
  const mains: JSX.Element[] = []
  for (let k = -2; k <= Math.ceil(span / S); k++) { const v = main + k * S; const m = Math.round(v * 20) % 10 === 0; mains.push(<g key={k}><line x1={x(v)} x2={x(v)} y1={34} y2={m ? 56 : 48} stroke={INK} strokeWidth={m ? 1.3 : 0.8} />{m && <text x={x(v)} y={72} fontSize={11} textAnchor="middle" fill={INK} fontFamily="IBM Plex Mono">{(Math.round(v * 20) / 20).toFixed(2)}</text>}</g>) }
  const vern: JSX.Element[] = []
  for (let k = 0; k <= N; k++) { const v = X + k * 0.049; vern.push(<g key={k}><line x1={x(v)} x2={x(v)} y1={86} y2={k % 10 === 0 ? 108 : 98} stroke={INK} strokeWidth={k % 10 === 0 ? 1.3 : 0.8} />{k % 10 === 0 && <text x={x(v)} y={122} fontSize={11} textAnchor="middle" fill={INK} fontFamily="IBM Plex Mono">{k}</text>}</g>) }
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W + 12} 132`} width={W + 12} role="img" aria-label="Main scale and vernier scale, cm">
        <rect x={2} y={30} width={W + 8} height={30} fill="#F6E7B8" stroke="#B9A35B" /><rect x={x(X) - 1} y={82} width={N * 0.049 * px + 4} height={30} fill="#DDE8F0" stroke="#8FA3B3" />
        {mains}{vern}<text x={6} y={14} fontSize={11} fill={INK}>main scale (cm)</text><text x={6} y={130} fontSize={11} fill={INK}>vernier scale</text>
      </svg>
    </div>
  )
}

export function Protractor({ angle, label }: { angle: number; label?: string }) {
  const cx = 130, cy = 130, R = 118, p = (deg: number, r: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)]
  const ticks: JSX.Element[] = []
  for (let d = 0; d <= 180; d++) { const major = d % 10 === 0, mid = d % 5 === 0; const [x1, y1] = p(d, R), [x2, y2] = p(d, R - (major ? 14 : mid ? 9 : 5)); ticks.push(<line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={major ? 1.2 : 0.6} />) }
  const labels = Array.from({ length: 19 }, (_, k) => k * 10).map(d => { const [x, y] = p(d, R - 26); return <text key={d} x={x} y={y + 3} fontSize={9} textAnchor="middle" fill={INK} fontFamily="IBM Plex Mono">{d}</text> })
  const [ex, ey] = p(angle, R + 6)
  return (
    <svg viewBox="0 0 260 150" width="100%" role="img" aria-label="Protractor">
      <path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} Z`} fill="#EAF4F8" stroke="#8FA3B3" />{ticks}{labels}
      <line x1={cx - R - 4} y1={cy} x2={cx + R + 4} y2={cy} stroke={INK} strokeWidth={1} /><line x1={cx} y1={cy} x2={ex} y2={ey} stroke="#D83A3A" strokeWidth={1.6} /><circle cx={cx} cy={cy} r={3} fill={INK} />
      {label && <text x={cx} y={146} fontSize={11} textAnchor="middle" fill={INK}>{label}</text>}
    </svg>
  )
}

export function ResBox({ ohms }: { ohms: number }) {
  const s = String(Math.round(ohms)).padStart(5, '0').split('')
  return (<div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0' }}>{s.map((d, i) => (<span key={i} className="mono" style={{ background: '#1F2A4D', color: '#F7F9FA', borderRadius: 5, padding: '4px 8px', fontSize: 20 }}>{d}</span>))}<span style={{ alignSelf: 'center', marginLeft: 6, fontWeight: 600 }}>Ω</span></div>)
}
