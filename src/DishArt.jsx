import { PHOTO } from './photos'
// Real Unsplash photo when the dish has one, otherwise code-drawn art.
const Plate = ({ children }) => (
  <g>
    <ellipse cx="200" cy="330" rx="150" ry="22" fill="#000" opacity=".35" />
    <circle cx="200" cy="200" r="150" fill="#f3ead9" />
    <circle cx="200" cy="200" r="128" fill="#fffaf0" stroke="#e5d7bd" strokeWidth="3" />
    {children}
  </g>
)

const art = {
  coffee: () => (
    <g>
      <ellipse cx="200" cy="335" rx="130" ry="18" fill="#000" opacity=".35" />
      <ellipse cx="200" cy="300" rx="135" ry="20" fill="#f3ead9" />
      <path d="M110 150 H290 Q290 290 200 295 Q110 290 110 150Z" fill="#fffaf0" />
      <path d="M290 175 q52 0 46 46 q-6 36 -52 30" stroke="#fffaf0" strokeWidth="14" fill="none" strokeLinecap="round" />
      <ellipse cx="200" cy="150" rx="90" ry="20" fill="#6b3a1e" />
      <ellipse cx="200" cy="150" rx="62" ry="13" fill="#c98a4b" />
      <path d="M200 140 q-22 -6 -14 6 q8 8 14 10 q6 -2 14 -10 q8 -12 -14 -6z" fill="#f6e3c4" />
    </g>
  ),
  cocktail: () => (
    <g>
      <ellipse cx="200" cy="335" rx="90" ry="14" fill="#000" opacity=".35" />
      <path d="M105 110 H295 L200 245 Z" fill="#fff" opacity=".22" stroke="#fff" strokeWidth="4" />
      <path d="M125 132 H275 L200 238 Z" fill="#e8892a" />
      <rect x="196" y="245" width="8" height="70" fill="#fff" opacity=".7" />
      <ellipse cx="200" cy="318" rx="55" ry="9" fill="#fff" opacity=".7" />
      <circle cx="290" cy="112" r="26" fill="#8bc34a" /><circle cx="290" cy="112" r="17" fill="#c5e1a5" />
      <circle cx="170" cy="165" r="11" fill="#c0392b" />
    </g>
  ),
  pastry: () => (
    <g>
      <ellipse cx="200" cy="320" rx="150" ry="18" fill="#000" opacity=".35" />
      <g transform="translate(200 230)">
        {[-70,-35,0,35,70].map((r,i)=><ellipse key={i} cx={r*1.5} cy={-Math.abs(r)*0.35} rx={40-Math.abs(r)/5} ry={74-Math.abs(r)/2.5} fill={i%2?'#d9902f':'#eaab4d'} transform={`rotate(${r*0.55} ${r*1.5} 0)`} />)}
        {[-70,-35,0,35,70].map((r,i)=><path key={i} d={`M${r*1.5-20} -30 q20 -10 40 0`} stroke="#b9701f" strokeWidth="4" fill="none" opacity=".6" />)}
      </g>
    </g>
  ),
  scissors: () => (
    <g>
      <ellipse cx="200" cy="345" rx="110" ry="14" fill="#000" opacity=".35" />
      <g transform="rotate(-22 200 200)"><rect x="191" y="40" width="18" height="225" rx="9" fill="#dfe6ea" /><rect x="197" y="44" width="6" height="150" rx="3" fill="#fff" opacity=".7" /></g>
      <g transform="rotate(22 200 200)"><rect x="191" y="40" width="18" height="225" rx="9" fill="#b3bec5" /></g>
      <circle cx="162" cy="300" r="34" stroke="#ffb627" strokeWidth="13" fill="none" />
      <circle cx="238" cy="300" r="34" stroke="#ffb627" strokeWidth="13" fill="none" />
      <circle cx="200" cy="200" r="9" fill="#455a64" />
    </g>
  ),
  fries: () => (
    <g>
      <ellipse cx="200" cy="335" rx="110" ry="18" fill="#000" opacity=".35" />
      {[0,1,2,3,4,5,6,7,8].map(i=><rect key={i} x={120+i*20} y={110+(i%3)*12} width="14" height="150" rx="5" fill="#f4c542" transform={`rotate(${(i-4)*4} ${127+i*20} 260)`} />)}
      <path d="M115 230 H285 L265 320 H135 Z" fill="#d93a2b" />
      <path d="M120 245 H280" stroke="#fff" strokeWidth="14" opacity=".9" />
    </g>
  ),
  drink: () => (
    <g>
      <ellipse cx="200" cy="335" rx="80" ry="14" fill="#000" opacity=".35" />
      <path d="M135 120 H265 L250 322 H150 Z" fill="#fff" opacity=".25" stroke="#fff" strokeWidth="4" />
      <path d="M142 170 H258 L248 316 H152 Z" fill="#ffc533" />
      <path d="M142 170 H258 L255 200 H145 Z" fill="#ffd966" />
      <rect x="226" y="40" width="10" height="150" rx="5" fill="#e63946" transform="rotate(12 231 190)" />
      <circle cx="190" cy="250" r="9" fill="#fff" opacity=".5" /><circle cx="215" cy="280" r="7" fill="#fff" opacity=".45" />
    </g>
  ),
  pizza: () => (
    <Plate>
      <circle cx="200" cy="200" r="112" fill="#d9822b" />
      <circle cx="200" cy="200" r="98" fill="#f2c14e" />
      <circle cx="200" cy="200" r="98" fill="#e8532b" opacity=".35" />
      {[[160,160],[235,150],[200,210],[145,230],[250,235],[195,125],[170,265],[240,280]].map(([x,y],i)=>(
        <g key={i}><circle cx={x} cy={y} r="19" fill="#b3261e" /><circle cx={x-5} cy={y-5} r="6" fill="#d9483b" /></g>
      ))}
      {[[205,175],[130,200],[265,195],[215,255]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="7" fill="#fff6d6" opacity=".9" />)}
      <path d="M200 200 L200 88 M200 200 L312 200 M200 200 L88 200 M200 200 L200 312" stroke="#b9701f" strokeWidth="2" opacity=".5" />
    </Plate>
  ),
  burger: () => (
    <g>
      <ellipse cx="200" cy="335" rx="140" ry="20" fill="#000" opacity=".35" />
      <path d="M90 190 Q200 60 310 190 Z" fill="#d98a2b" />
      {[[150,150],[200,125],[250,150],[175,165],[230,170]].map(([x,y],i)=><ellipse key={i} cx={x} cy={y} rx="6" ry="3" fill="#fff0c8" />)}
      <rect x="85" y="190" width="230" height="16" rx="8" fill="#6bbf3a" />
      <path d="M85 206 H315 L300 232 L285 214 L260 238 L235 214 L200 240 L170 214 L140 238 L120 214 L100 232 Z" fill="#ffc533" />
      <rect x="88" y="224" width="224" height="30" rx="14" fill="#4a2312" />
      <rect x="95" y="250" width="210" height="28" rx="14" fill="#5b2c17" />
      <rect x="92" y="272" width="216" height="14" rx="7" fill="#e7482c" />
      <path d="M90 288 H310 Q310 318 200 318 Q90 318 90 288 Z" fill="#cf7a22" />
    </g>
  ),
  sushi: () => (
    <Plate>
      {[[150,170],[250,170],[150,245],[250,245]].map(([x,y],i)=>(
        <g key={i}>
          <circle cx={x} cy={y} r="36" fill="#1b2a24" />
          <circle cx={x} cy={y} r="29" fill="#fffdf7" />
          <circle cx={x} cy={y} r="14" fill={['#ff7a5c','#7bc96f','#ff7a5c','#f4b942'][i]} />
          {[0,1,2,3,4,5].map(k=><circle key={k} cx={x+Math.cos(k)*21} cy={y+Math.sin(k)*21} r="2.2" fill="#f2d58a" />)}
        </g>
      ))}
      <rect x="180" y="190" width="40" height="9" rx="4" fill="#e9546b" transform="rotate(-18 200 195)" />
      <circle cx="200" cy="288" r="9" fill="#9ccc4a" />
    </Plate>
  ),
  acai: () => (
    <g>
      <ellipse cx="200" cy="335" rx="130" ry="18" fill="#000" opacity=".35" />
      <path d="M70 170 H330 Q320 300 200 310 Q80 300 70 170 Z" fill="#fff4e0" />
      <path d="M80 175 Q200 120 320 175 Q310 215 200 215 Q90 215 80 175 Z" fill="#5b1a82" />
      <path d="M110 170 Q160 130 200 150 Q250 130 295 170 Q250 190 200 185 Q150 190 110 170Z" fill="#7a2ba8" />
      {[[130,150],[165,140],[200,148],[240,140],[272,150]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="16" fill={['#e8e2c8','#ffb627','#e63946','#e8e2c8','#ffb627'][i]} />)}
      <path d="M150 135 q20 -40 30 -5" stroke="#6bbf3a" strokeWidth="9" fill="none" strokeLinecap="round" />
      {[[175,152],[215,130],[255,155],[145,165],[300,160]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="5" fill="#d9a15b" />)}
    </g>
  ),
  plate: () => (
    <Plate>
      <path d="M120 160 Q200 110 285 150 Q300 215 245 235 Q150 250 118 215 Z" fill="#7b2d1a" />
      <path d="M135 165 Q200 130 270 158 Q282 205 238 220 Q160 232 132 205 Z" fill="#a33d22" />
      {[0,1,2].map(i=><path key={i} d={`M${150+i*38} 160 q${14} 38 0 62`} stroke="#f3c9a0" strokeWidth="6" fill="none" opacity=".7" />)}
      <ellipse cx="135" cy="270" rx="46" ry="26" fill="#fffdf4" />
      {[...Array(14)].map((_,i)=><ellipse key={i} cx={110+(i%7)*9} cy={262+Math.floor(i/7)*12} rx="4" ry="2" fill="#f1e8cf" />)}
      <ellipse cx="268" cy="272" rx="40" ry="24" fill="#d8a54c" />
      {[...Array(18)].map((_,i)=><circle key={i} cx={240+(i*13)%58} cy={258+(i*7)%26} r="3" fill="#b9792b" />)}
      <path d="M200 120 q-12 -18 0 -34" stroke="#6bbf3a" strokeWidth="5" fill="none" />
    </Plate>
  ),
}

export default function DishArt({ kind, colors, mini, iid }) {
  const photo = iid && PHOTO[iid]
  if (photo && mini) return <div className="relative w-full h-full overflow-hidden"><img src={photo} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" /></div>
  if (photo) return <div className="absolute inset-0 overflow-hidden bg-black"><img src={photo} alt="" draggable={false} className="kenburns absolute inset-0 w-full h-full object-cover" /></div>
  const Art = art[kind] || art.plate
  if (mini) return (
    <div className="relative w-full h-full" style={{ background: `radial-gradient(100% 80% at 50% 40%, ${colors[1]}66 0%, ${colors[0]} 80%)` }}>
      <svg viewBox="0 0 400 360" className="absolute inset-0 w-full h-full p-2"><Art /></svg>
    </div>
  )
  return (
    <div className="absolute inset-0 grain" style={{ background: `radial-gradient(120% 80% at 50% 38%, ${colors[1]}55 0%, ${colors[0]} 62%, #0d0b09 100%)` }}>
      <div className="absolute left-1/2 top-[30%] -translate-x-1/2 w-[86vw] max-w-[430px] float">
        <svg viewBox="0 0 400 360" className="w-full drop-shadow-2xl"><Art /></svg>
        {[0,1,2].map(i => (
          <span key={i} className="steam absolute -top-4 w-3 h-16 rounded-full bg-white/40 blur-md" style={{ left: `${34 + i*16}%`, animationDelay: `${i*0.9}s` }} />
        ))}
      </div>
    </div>
  )
}
