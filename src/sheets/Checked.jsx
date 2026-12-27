// What "License checked" means, and what it does not. setSheet({ type: 'checked', checked, kind })
import { dateSay } from '../sellers'
import { Sheet, Icon, Button } from '../ui'

export default function Checked({ sheet, onClose }) {
  const looked = ['Their food license', 'Their latest health inspection', 'Their proof of insurance', ...(sheet.kind === 'kitchen' ? ['Their letter from the kitchen they rent, and we called it'] : [])]
  return (
    <Sheet title="License checked" onClose={onClose}>
      <p className="text-body">On {dateSay(sheet.checked)} we looked at:</p>
      <ul className="mt-3 space-y-2.5" data-testid="checked-list">{looked.map(x => <li key={x} className="flex items-start gap-2.5 text-body font-semibold"><span aria-hidden className="mt-0.5 w-6 h-6 rounded-full bg-gold text-on-gold grid place-items-center shrink-0"><Icon.Check size={13} /></span>{x}</li>)}</ul>
      <p className="mt-5 text-body font-bold">We looked at their papers. We don&#8217;t inspect kitchens.</p>
      <p className="mt-1 text-ui text-soft">It is not a promise about the food.</p>
      <Button full variant="outline" className="mt-5" onClick={onClose}>OK</Button>
    </Sheet>)
}
