// Onboarding.jsx — first run (owner: feed builder). Three short screens in the Front Window look.
// 1 what it is · 2 how check-in works · 3 your area and distance. No sign-up wall, no permission prompts:
// location and camera are asked only when a screen needs them (the scanner, Go there).
import { useState } from 'react'
import { useApp } from './store'
import { byId, HOODS } from './api'
import { Icon, Button, Chip, Segmented, ShopFront } from './ui'

const DIST = [['0.5', '0.5 mi'], ['1', '1 mi'], ['2', '2 mi']]

// The counter card the owner puts by the till: a drawn scan frame around a code, in gold on black.
function ScanDraw() {
  const cells = [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [2, 1], [4, 1], [1, 2], [2, 2], [3, 2], [0, 3], [2, 3], [4, 3], [0, 4], [1, 4], [3, 4], [4, 4]]
  return (
    <svg aria-hidden width="150" height="150" viewBox="0 0 150 150" fill="none" className="block mx-auto land:w-[84px] land:h-[84px]">
      <g stroke="var(--color-gold)" strokeWidth="4" strokeLinecap="round">
        <path d="M6 38V14a8 8 0 0 1 8-8h24M112 6h24a8 8 0 0 1 8 8v24M144 112v24a8 8 0 0 1-8 8h-24M38 144H14a8 8 0 0 1-8-8v-24" />
      </g>
      <g fill="var(--color-cream)">{cells.map(([x, y]) => <rect key={x + '-' + y} x={30 + x * 18} y={30 + y * 18} width="14" height="14" rx="3" />)}</g>
    </svg>)
}

const STEPS = [[Icon.Go, 'Go there', 'Walk or drive to the shop.'], [Icon.Scan, 'Scan the code', 'It is on a card at the counter.'], [Icon.Ticket, 'Use your first-visit deal', 'Some places give one the first time.']]

export default function Onboarding() {
  const { s, set } = useApp()
  const [step, setStep] = useState(0)
  const slice = byId.slice || Object.values(byId)[0]
  const radius = String(s.radius || 1)
  const next = () => step < 2 ? setStep(step + 1) : set('onboarded', true)
  return (
    <div className="h-full flex flex-col bg-bg wide:bg-transparent">
      <div className="pt-[max(12px,env(safe-area-inset-top))] px-5 flex items-center justify-between h-14 shrink-0">
        <div className="flex gap-1.5" role="img" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map(i => <span key={i} aria-hidden className={`h-1.5 w-1.5 rounded-full dot-step ${i === step ? 'bg-gold' : 'bg-line'}`} style={{ scale: i === step ? '4 1' : '1 1', marginInline: i === step ? 9 : 0 }} />)}
        </div>
        {step < 2 && <button onClick={() => set('onboarded', true)} className="min-h-11 px-2 -mr-2 text-ui font-semibold text-soft">Skip</button>}
      </div>

      <div className="flex-1 overflow-y-auto px-6 pt-2 hide-scroll" key={step}>
        <div className="fadein min-h-full flex flex-col">
          {step === 0 && (<>
            <div className="flex justify-center mt-2 mb-6 land:mb-3"><ShopFront place={slice} lit={false} width={Math.max(120, Math.min(236, typeof innerWidth === 'number' ? innerWidth - 100 : 236, typeof innerHeight === 'number' ? Math.round(innerHeight * (innerHeight < 500 ? 0.22 : 0.32)) : 236))} /></div>
            <h1 className="display text-t1 max-[360px]:text-t2">The good spots near your house</h1>
            <p className="text-body text-soft mt-3">Short clips from small, family-run places close to you. Nearest first. One place, one slot. Nobody pays to move up.</p>
          </>)}
          {step === 1 && (<>
            <div className="mt-4 mb-6 land:mt-1 land:mb-2"><ScanDraw /></div>
            <h1 className="display text-t1 max-[360px]:text-t2">Scan the code at the counter</h1>
            <p className="text-body text-soft mt-3">That is your proof you went. Places you have been to say <b className="text-ink font-semibold">Been here</b>. The rest say <b className="text-ink font-semibold">New to you</b>.</p>
            <ul className="mt-6 flex flex-col gap-3.5 pb-4">
              {STEPS.map(([Ic, h, d]) => <li key={h} className="flex items-center gap-3.5"><span className="w-11 h-11 rounded-md border border-line grid place-items-center text-gold shrink-0"><Ic size={22} /></span><span className="min-w-0"><span className="block text-ui font-bold">{h}</span><span className="block text-cap text-muted">{d}</span></span></li>)}
            </ul>
          </>)}
          {step === 2 && (<>
            <div className="mt-4"><Icon.Pin size={32} color="var(--color-gold)" /></div>
            <h1 className="display text-t1 max-[360px]:text-t2 mt-3">Where is home?</h1>
            <p className="text-body text-soft mt-3">Pick your area and how far you will go. We show places near it first.</p>
            <div className="eyebrow mt-6">Area</div>
            <div className="flex flex-wrap gap-2 mt-2.5">{HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h}</Chip>)}</div>
            <div className="eyebrow mt-6 mb-2.5">How far</div>
            <Segmented label="Distance" options={DIST} value={radius} onChange={v => set('radius', Number(v))} />
            <p className="text-cap text-muted mt-5 pb-4">No account needed. We ask where you are only when you check in or get directions.</p>
          </>)}
        </div>
      </div>

      <div className="px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shrink-0">
        <Button full onClick={next}>{step === 2 ? 'Start watching' : 'Continue'}</Button>
        <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} aria-hidden={step === 0} tabIndex={step === 0 ? -1 : 0} className={`w-full text-center text-cap font-semibold text-muted mt-1 min-h-11 ${step === 0 ? 'invisible' : ''}`}>Back</button>
      </div>
    </div>)
}
