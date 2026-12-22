import { isDemo } from './demo'
export const waiting = ({ sends, demoSends = [], uid, blocks }) => sends.filter(s => s.to_id === uid && !s.answer && !blocks[s.from_id]).length + demoSends.filter(s => isDemo(s.from_id) && !s.answer).length
