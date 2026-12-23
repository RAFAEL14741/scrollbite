import { isDemo } from './demo'
export const waiting = ({ sends, demoSends = [], uid, blocks, tester }) => sends.filter(s => s.to_id === uid && !s.answer && !blocks[s.from_id]).length + (tester ? demoSends.filter(s => isDemo(s.from_id) && !s.answer).length : 0) // a red dot means a person; the made-up ones only call somebody who tests
