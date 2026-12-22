// Demo.jsx — what explains the labelled demo: the sheet behind every Demo tag, and checking in at a made-up place.
import { useApp } from './store'
import { hide, isDemo } from './demo'
import { Standing } from './CheckIn'
import { Icon, Bite, Button, DemoTag, Sheet } from './ui'

/** Opens from any Demo tag: setSheet({ type: 'demo' }). */
export function DemoSheet({ onClose }) {
  const { say } = useApp()
  return (
    <Sheet title="This is a demo" onClose={onClose}>
      <p className="text-body">The people and places are made up. What you do here stays on your phone. Real clips come first as people post them.</p>
      <Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>Keep it</Bite>
      <div className="mt-1 flex justify-center"><Button variant="text" onClick={() => { onClose(); hide(); say('Demo hidden. Settings brings it back.') }}>Hide demo</Button></div>
    </Sheet>)
}

/** Checking in at a demo place: the same page as a real one, without asking for your location. */
export function DemoCheckIn({ p }) {
  const { back, doCheckIn, setSheet } = useApp()
  return (
    <Standing p={p} onClose={back} human="You are at" testid="demo-checkin" note={<p className="mt-2"><DemoTag onClick={() => setSheet({ type: 'demo' })} className="!text-current" /></p>}>
      <p className="mb-4 text-ui font-semibold max-w-[320px]">At a real place, your phone&#8217;s location proves it. Here you can just tap.</p>
      <Bite icon={<Icon.Here />} onClick={() => doCheckIn(p)}>Check in</Bite>
    </Standing>)
}

/** A quiet way into the practice, where a real place is out of reach. Gone when there is no demo. */
export function TryDemo({ to = 'checkin', className = '' }) {
  const { demoPlaces, visited, nav } = useApp(), p = demoPlaces.find(x => to === 'checkin' || visited(x)) || demoPlaces[0]; if (!p || !isDemo(p)) return null
  return <Button variant="text" className={className} onClick={() => nav(to === 'create' && visited(p) ? `/create/${p.key}` : `/checkin/done/${p.key}`)}>Try it with a demo place</Button>
}
