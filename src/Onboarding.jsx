import { useState } from 'react'
import { Bell, MapPin } from 'lucide-react'
import { useApp } from './store'
import { DIETS } from './meta'
import { HOODS } from './data'

export default function Onboarding() {
  const { s, set, say } = useApp()
  const [step, setStep] = useState(0)
  const next = () => step < 2 ? setStep(step + 1) : (set('onboarded', true), say('Welcome to ScrollBite'))
  const Chip = ({ on, onClick, children }) => <button onClick={onClick} className={`px-4 py-3 rounded-full text-[15px] font-semibold transition ${on ? 'bg-[var(--hot)]' : 'bg-white/10'}`}>{children}</button>
  return (
    <div className="h-full flex flex-col">
      <div className="h-1.5 flex bg-black/5"><div className="h-full transition-all duration-300" style={{ width: `${(step + 1) * 33.4}%`, background: 'linear-gradient(90deg,#ffb627,var(--hot))' }} /></div>
      <div className="flex-1 overflow-y-auto px-5 pt-10 hide-scroll">
        {step === 0 && (<>
          <h1 className="display text-[40px] leading-[1.02] font-extrabold">Any allergies or restrictions?</h1>
          <p className="text-white/60 mt-3">We'll hide dishes that don't fit. Skip it if none apply.</p>
          <div className="flex flex-wrap justify-center gap-2.5 mt-8">
            {DIETS.map(d => <Chip key={d.id} on={s.diet.includes(d.id)} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])}>{d.label}</Chip>)}
          </div>
          <p className="text-[12px] text-white/50 mt-8 text-center">Demo note: these tags are our best guesses, not real allergen info. Always ask the restaurant if an allergy is serious.</p>
        </>)}
        {step === 1 && (<>
          <MapPin size={56} className="text-[var(--hot)]" />
          <h1 className="display text-[40px] leading-[1.02] font-extrabold mt-4">Where in Philly?</h1>
          <p className="text-white/60 mt-3">Pick your area. We show places near it first.</p>
          <div className="flex flex-wrap gap-2.5 mt-8">
            {HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h === 'All' ? 'All of Philly' : h}</Chip>)}
          </div>
        </>)}
        {step === 2 && (<>
          <Bell size={56} className="text-[var(--hot)]" />
          <h1 className="display text-[40px] leading-[1.02] font-extrabold mt-4">Get order updates and fresh deals</h1>
          <p className="text-white/60 mt-3">Turn on notifications so you hear when a friend posts or a deal drops. You can change this later.</p>
          <button onClick={() => set('notif', v => !v)} className={`mt-8 px-5 py-3 rounded-full font-bold ${s.notif ? 'bg-[var(--hot)]' : 'bg-white/10'}`}>{s.notif ? 'Notifications on' : 'Turn on notifications'}</button>
          <p className="text-[12px] text-white/50 mt-3">Demo: nothing is actually sent yet.</p>
        </>)}
      </div>
      <div className="px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">
        <button onClick={next} className="w-full rounded-2xl py-4 font-extrabold display text-lg keep-white" style={{ background: '#3a3330' }}>{step === 2 ? 'Start scrolling' : 'Continue'}</button>
        {step > 0 && <button onClick={() => setStep(step - 1)} className="w-full text-center text-sm text-white/50 mt-3">Back</button>}
      </div>
    </div>
  )
}
