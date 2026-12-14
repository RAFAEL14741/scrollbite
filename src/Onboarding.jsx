import { useState } from 'react'
import { Bell, MapPin, Check, Leaf, Sprout, WheatOff, MilkOff, Ham, Beef, Nut, Shell } from 'lucide-react'
import { Thumb } from './ui'
import { useApp } from './store'
import { DIETS, ALL_DISHES, dietOk, HOODS } from './api'

const ICONS = { vegetarian: Leaf, vegan: Sprout, gluten: WheatOff, lactose: MilkOff, nopork: Ham, nobeef: Beef, nonuts: Nut, noshell: Shell }
const seen = new Set()
const SHOW = ALL_DISHES.filter(d => !seen.has(d.placeId) && seen.add(d.placeId)).slice(0, 6)

export default function Onboarding() {
  const { s, set, say } = useApp()
  const [step, setStep] = useState(0)
  const next = () => step < 2 ? setStep(step + 1) : (set('onboarded', true), say('Welcome to ScrollBite'))
  const Chip = ({ on, onClick, children }) => <button onClick={onClick} aria-pressed={!!on} className="chip !h-11 !px-4 !text-ui">{children}</button>
  return (
    <div className="h-full flex flex-col bg-bg">
      <div className="pt-[max(12px,env(safe-area-inset-top))] px-5 flex gap-1.5" aria-label={`Step ${step + 1} of 3`}>{[0, 1, 2].map(k => <span key={k} className="flex-1 h-1 rounded-full bg-surface overflow-hidden"><span className="block h-full bg-accent origin-left transition-transform duration-300" style={{ transform: `scaleX(${k <= step ? 1 : 0})` }} /></span>)}</div>
      <div className="flex-1 overflow-y-auto px-5 pt-8 hide-scroll" key={step}><div className="fadein">
        {step === 0 && (<>
          <div className="eyebrow">Step 1 · Diet</div><h1 className="display text-t1 mt-2">Any allergies or restrictions?</h1>
          <p className="text-ui text-muted mt-2">We hide dishes that don't fit. Skip it if none apply.</p>
          <div className="grid grid-cols-3 gap-2 mt-5">
            {SHOW.map(d => { const ok = dietOk(d.id, s.diet); return (
              <div key={d.id} className="relative rounded-sm overflow-hidden h-20 transition-opacity duration-300" style={{ opacity: ok ? 1 : .25 }}>
                <Thumb placeId={d.placeId} itemId={d.id} cls="w-full h-full" />
                {!ok && <span className="absolute inset-0 grid place-items-center text-mini font-bold uppercase tracking-wide text-white bg-black/45">hidden</span>}
              </div>) })}
          </div>
          <div className="grid grid-cols-2 gap-2.5 mt-5">
            {DIETS.map(d => { const on = s.diet.includes(d.id), Ic = ICONS[d.id] || Leaf; return (
              <button key={d.id} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} aria-pressed={on} className={`relative flex items-center gap-2.5 px-3.5 h-12 rounded-md text-ui font-semibold text-left ${on ? 'bg-ink text-bg' : 'bg-surface'}`}>
                <Ic size={18} />{d.label}{on && <Check size={15} strokeWidth={3} className="absolute right-3" />}
              </button>) })}
          </div>
          <p className="text-cap text-muted mt-5">These tags are best guesses, not allergen info. Always ask the restaurant if an allergy is serious.</p>
        </>)}
        {step === 1 && (<>
          <div className="eyebrow">Step 2 · Area</div><h1 className="display text-t1 mt-2 flex items-center gap-2"><MapPin size={28} className="text-accent" />Where in Philly?</h1>
          <p className="text-ui text-muted mt-2">Pick your area. We show places near it first.</p>
          <div className="flex flex-wrap gap-2 mt-6">
            {HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h === 'All' ? 'All of Philly' : h}</Chip>)}
          </div>
        </>)}
        {step === 2 && (<>
          <div className="eyebrow">Step 3 · Updates</div><h1 className="display text-t1 mt-2">Get order updates and new deals</h1>
          <p className="text-ui text-muted mt-2">Turn on notifications so you hear when a friend posts or a deal drops. You can change this later.</p>
          <button onClick={() => set('notif', v => !v)} aria-pressed={s.notif} className={`mt-6 w-full flex items-center gap-3 rounded-md px-4 h-14 text-ui font-semibold ${s.notif ? 'bg-ink text-bg' : 'bg-surface'}`}><Bell size={19} />{s.notif ? 'Notifications on' : 'Turn on notifications'}</button>
          <p className="text-cap text-muted mt-3">Nothing is sent yet. You can change this later in Settings.</p>
        </>)}
      </div></div>
      <div className="px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">
        <button onClick={next} className="w-full btn btn-primary">{step === 2 ? 'Start scrolling' : 'Continue'}</button>
        {step > 0 && <button onClick={() => setStep(step - 1)} className="w-full text-center text-cap text-muted mt-1 min-h-10">Back</button>}
      </div>
    </div>
  )
}
