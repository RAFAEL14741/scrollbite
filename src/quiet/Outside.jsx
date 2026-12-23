// Outside.jsx — inside Instagram's or TikTok's own browser: what to do, as a page (Join, Sign in) and as a sheet (everything else).
import { useApp } from '../store'
import { shareUrl } from '../invite'
import { inApp, isApple, realBrowser } from '../inapp'
import { Bite, Button, CopyBtn, Sheet, useCopy } from '../ui'
import { Quiet } from './parts'

const Step = ({ n, children }) => <li className="flex items-start gap-4 py-2.5"><span className="display text-t2 w-6 shrink-0 text-center">{n}</span><span className="text-body font-medium pt-0.5">{children}</span></li>
const More = () => <span aria-label="the three dots" className="inline-flex items-center gap-[3px] px-2 h-7 rounded-full bg-raised align-middle">{[0, 1, 2].map(i => <i key={i} aria-hidden className="w-1 h-1 rounded-full bg-ink" />)}</span>
function How({ path, onDone }) {
  const { route, say } = useApp(), copy = useCopy(), url = shareUrl(path || (/^\/(join|signin)$/.test(route.path) ? '/join' : route.path)) || shareUrl('/')
  return <><ol className="mt-3"><Step n={1}>Tap <More /> at the top.</Step><Step n={2}>Tap <b>Open in {isApple ? 'browser' : 'Chrome'}</b> or <b>Open in external browser</b>.</Step></ol>
    <p className="mt-3 text-ui font-medium text-soft">Not there? Copy the link and paste it in {realBrowser}.</p>
    {onDone ? <CopyBtn copy={copy} text={url} msg={`Copied. Now open ${realBrowser}.`} label="Copy the link" onDone={onDone} /> : <Bite className="mt-4" onClick={async () => { if (!await copy(url, `Copied. Now open ${realBrowser}.`)) say(url) }}>Copy the link</Bite>}</>
}
export default function Outside({ why, onBack }) {
  return <Quiet back={onBack} tone="orange" human={`${inApp()} forgets you`} title={`Open it in\n${realBrowser}`} food="burger_2" max={84} testid="outside"><p className="mt-10 text-body font-medium">You are in {inApp()}&#8217;s own browser. It keeps nothing, so you would lose your account right after you {why}.</p><How /></Quiet>
}
export function SafariSheet({ sheet, onClose }) {
  return <Sheet title={`Open it in ${realBrowser}`} onClose={onClose}><p className="text-body">To {sheet.why || 'do that'}, leave {inApp() || 'this app'} first. Its own browser forgets you.</p><How path={sheet.path} onDone={onClose} />{sheet.stay && <Button variant="text" className="mt-2" onClick={() => { onClose(); sheet.stay() }}>Try it here anyway</Button>}</Sheet>
}
