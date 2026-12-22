import { useApp } from '../store'
import { Sheet } from '../ui'
import { Flag, Ban, Row, useSure } from './parts'

function PersonSheet({ sheet, onClose }) {
  const { blocks, setBlock, setSheet } = useApp(), p = sheet.person, on = !!blocks[p.id], [sure, ask] = useSure()
  return <Sheet title={p.name} onClose={onClose}><div className="lines"><Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { reported_user: p.id }, what: 'person' })}>Report {p.name}</Row><Row icon={Ban} danger={!on} onClick={() => (on ? setBlock(p, false).then(onClose) : ask('b', async () => { if (await setBlock(p, true)) onClose() }))}>{on ? `Unblock ${p.name}` : sure === 'b' ? 'Tap again to block. You will not see each other.' : `Block ${p.name}`}</Row></div></Sheet>
}
export default PersonSheet
