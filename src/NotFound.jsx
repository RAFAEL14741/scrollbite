// NotFound.jsx — an address that leads nowhere, or a place nobody knows (what = 'place'). Often the only page somebody sees who came
// from a shared link, so it says what happened, gives them food, and tells a stranger how to get a picture of themselves removed.
import { useApp } from './store'
import { BigName, Bite, Button, TopBar, Food, toneOfFood, useBar } from './ui'

export default function NotFound({ what }) {
  const { back, nav } = useApp(), place = what === 'place'; useBar('#FFB81C')
  return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood('fries')} data-testid="notfound">
      <TopBar light onBack={back} />
      <div className="relative z-10 px-5 pt-2"><BigName name="Nothing on this plate" max={innerHeight < 640 ? 56 : 76} lines={2} pad={60} /><p className="mt-3 text-body font-semibold max-w-[290px]">{place ? 'We could not find that place. It may have closed for good.' : 'This link does not lead anywhere. Maybe what was here is gone.'}</p></div>
      <div aria-hidden className="relative flex-1 min-h-[170px] land:min-h-[70px] overflow-x-clip"><Food id="fries" px={innerHeight < 460 ? 150 : innerHeight < 640 ? 180 : 270} eager shadow rotate={10} className="absolute right-0 top-[44%] -translate-y-1/2 food-in" /></div>
      <div className="relative px-5 pb-[max(10px,env(safe-area-inset-bottom))]"><Bite onClick={() => nav('/pick', { replace: true })}>Find me something</Bite>
        <Button variant="text" className="mt-1.5 text-cap" onClick={() => nav('/help/remove')}>Want a picture taken down?</Button></div>
    </div>)
}
