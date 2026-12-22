import { Sheet, Icon, FoodTile } from '../ui'

const PostPlaceSheet = ({ sheet, onClose }) => <Sheet title="Which place?" onClose={onClose}><div className="lines">{sheet.places.map(p => <button key={p.key} type="button" onClick={() => { dispatchEvent(new CustomEvent('sb:postplace', { detail: p.key })); onClose() }} className="row-press w-full min-h-[72px] flex items-center gap-4 text-left"><FoodTile place={p} size={48} /><span className="flex-1 min-w-0 text-t4 font-bold line-clamp-2">{p.name}</span>{sheet.at === p.key && <Icon.Check size={20} />}</button>)}</div></Sheet>
export default PostPlaceSheet
