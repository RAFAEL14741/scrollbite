// node test/hours.test.mjs : the opening hours reader. Unknown must stay unknown.
import assert from 'node:assert'
import { parseHours, openState, arrival, weekRows, clock } from '../src/hours.js'
const at = (day, h, m = 0) => ({ day, mins: h * 60 + m, holiday: false }), st = (hours, now) => openState({ hours }, now)
assert.equal(st('Mo-Su 11:00-23:00', at(0, 18)).label, 'Open until 11pm')
assert.equal(st('Mo-Su 11:00-23:00', at(0, 22, 30)).label, 'Closes soon, 11pm')
assert.equal(st('Mo-Fr 07:00-18:00; Sa,Su 08:00-16:00', at(4, 19)).label, 'Closed, opens 8am tomorrow')
assert.equal(st('Mo-Fr 07:00-18:00, Sa 08:00-16:00', at(5, 9)).open, true)
assert.equal(st('Mo-Fr 07:00-18:00, Sa 08:00-16:00', at(5, 17)).label, 'Closed, opens 7am Monday')
assert.equal(st('Mo-Sa 16:00-02:00; Su off', at(6, 1)).label, 'Open until 2am') // Saturday night, 1am on Sunday
assert.equal(st('Mo-Sa 16:00-02:00; Su off', at(6, 3)).open, false)
assert.equal(st('Tu-Su 12:00-15:00,17:00-22:00', at(1, 16)).label, 'Closed, opens 5pm')
assert.equal(st('11:00-22:00', at(3, 12)).open, true)
assert.equal(st('24/7', at(3, 3)).label, 'Open now')
assert.equal(st('Mo-Su 11:00-22:00; PH off', at(3, 12)).open, true)
assert.equal(st('Fr-Mo 11:00-22:00', at(0, 12)).open, true); assert.equal(st('Fr-Mo 11:00-22:00', at(1, 12)).open, false)
for (const x of ['Apr-Oct Mo-Su 11:00-21:00', 'Mo-Su 11:00+', 'sunrise-sunset', 'by appointment', 'Mo-Fr 9-5', 'week 1-20 Mo 10:00-12:00', 'Mo[1] 10:00-12:00', '', null, 'Mo-Su 25:00-26:00']) assert.equal(parseHours(x), null, String(x))
assert.equal(openState({ hours: 'Mo-Su 11:00-23:00' }, { ...at(4, 12), holiday: true }).known, false)
assert.deepEqual(arrival({ hours: 'Mo-Su 11:00-23:00' }, at(0, 22, 50), 8), { ok: false, text: 'Closes at 11pm, too tight to make it' })
assert.equal(arrival({ hours: null }, at(0, 18, 30), 8).text, 'There by 6:38pm')
assert.deepEqual(weekRows({ hours: 'Mo-Fr 07:00-18:00; Sa,Su 08:00-16:00' }), [['Mon to Fri', '7am to 6pm'], ['Sat to Sun', '8am to 4pm']])
assert.equal(clock(1440), 'midnight')
console.log('hours ok')
