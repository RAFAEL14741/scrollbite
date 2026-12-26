// Which place page has an Order button: the made-up Demo Burger and nobody else. A real place never gets in here.
const AT = { 'demo-burger': 'demo' } // place id -> the shop's key at /order/:key
/** The shop's key, null = no button. */
export const orderKey = place => (place && Object.hasOwn(AT, place.id) ? AT[place.id] : null)
let dish = null
/** Order this one dish: its tray opens on the order page, once. */
export const askDish = id => { dish = id }
export const takeDish = () => { const d = dish; dish = null; return d }
