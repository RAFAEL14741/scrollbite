// NotFound.jsx — any unknown URL, or a place id that does not exist (FOUNDATION-OWNED, simple on purpose).
import { useApp } from './store'
import { Button } from './ui'

export default function NotFound({ what }) {
  const { go } = useApp()
  return (
    <div className="min-h-full grid place-items-center text-center px-8" data-testid="not-found">
      <div>
        <div className="eyebrow">Nothing here</div>
        <h1 className="display text-t2 mt-2">{what === 'place' ? 'We could not find that place' : 'This page does not exist'}</h1>
        <p className="text-ui text-soft mt-2">The link may be old or typed wrong.</p>
        <div className="mt-6 flex gap-2.5 justify-center">
          <Button onClick={() => go('discover')}>Discover places</Button>
          <Button variant="outline" onClick={() => go('watch')}>Watch</Button>
        </div>
      </div>
    </div>)
}
