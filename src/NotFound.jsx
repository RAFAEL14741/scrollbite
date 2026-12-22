// NotFound.jsx — an address that leads nowhere, or a place nobody knows (what = 'place').
import { useApp } from './store'
import { useTall } from './CheckIn'
import { BigName, Bite, BackBtn, Food, toneOfFood, useBar } from './ui'

export default function NotFound({ what }) {
  const { back, go } = useApp(), tall = useTall(); useBar('#FFB81C')
  return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood('fries')} data-testid="notfound">
      <div className="pt-[max(14px,env(safe-area-inset-top))] px-4"><BackBtn light onClick={back} /></div>
      <div className="relative z-10 px-5 pt-5"><BigName name="Nothing on this plate" max={tall < 640 ? 56 : 76} lines={2} pad={60} /><p className="mt-3 text-body font-semibold max-w-[280px]">{what === 'place' ? 'We could not find that place. It may have closed.' : 'This link does not lead anywhere.'}</p></div>
      <div aria-hidden className="relative flex-1 min-h-[180px] land:min-h-[70px] overflow-x-clip"><span className="absolute rounded-full bg-circle w-[340px] h-[340px] max-[340px]:w-[250px] max-[340px]:h-[250px] land:w-[210px] land:h-[210px] -right-[60px] top-1/2 -translate-y-1/2" /><Food id="fries" px={tall < 460 ? 150 : tall < 640 ? 190 : 270} eager shadow rotate={10} className="absolute right-2 top-1/2 -translate-y-1/2" /></div>
      <div className="relative px-5 pb-[max(18px,env(safe-area-inset-bottom))]"><Bite onClick={() => go('discover')}>Find food</Bite></div>
    </div>)
}
