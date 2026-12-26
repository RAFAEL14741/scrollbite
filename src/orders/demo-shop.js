// The one shop that takes orders: made up, always tagged Demo. Its dishes are the ones on /place/demo-burger/menu.
// A real place never gets in here.
import { demoMenu } from '../demo/menu.js'

export const SHOP = {
  key: 'demo', name: 'Demo Burger', demo: true,
  opens: 0, closes: 1440, // open all day, so the demo can be tried at any hour
  taxBps: 800, // 8%: Philadelphia, prepared food
  prepMin: 20,
  dishes: demoMenu({ id: 'demo-burger' }).map(({ id, name, cents, section, words, photo, cut }) => ({ id, name, cents, section, words, photo, cut, off: false })),
  delivery: { kind: 'phone', value: '215-555-0142' }, // its own drivers; a number from the block kept for fiction
}
// Who takes the money: 'standin' (the labelled test page in this app) or 'stripe' (a test Stripe account, through the function "orders").
export const PAY_BY = 'standin'
