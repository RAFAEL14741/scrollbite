import { useApp } from '../store'
import { AREAS } from '../places'
import { tick } from '../fx'
import { Sheet, Bite, Button, Chip, Icon } from '../ui'

function AreaSheet({ onClose }) {
  const { phone, setP, gps, findMe, gpsState, oops } = useApp()
  return (
    <Sheet title="Where do you start from?" onClose={onClose}>
      {gps ? <Button full variant="outline" icon={<Icon.Locate size={20} />} onClick={() => findMe().then(onClose, e => oops(e, e.message))}>Using your location</Button> : <Bite busy={gpsState === 'busy'} icon={<Icon.Locate />} onClick={() => findMe().then(onClose, e => oops(e, e.message))}>Use my location</Bite>}
      <p className="eyebrow mt-6">{gps ? 'Used when your location is off' : 'Or pick an area'}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">{Object.keys(AREAS).map(a => <Chip key={a} on={phone.area === a} onClick={() => { tick(); setP('area', a); if (!gps) setTimeout(onClose, 160) }}>{a}</Chip>)}</div>
    </Sheet>)
}
export default AreaSheet
