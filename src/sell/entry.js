// entry.js — is there a "Sell your food here" row? When the switch is on, for Rafael, and for somebody who already is a seller.
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { mySeller } from '../db/sellers.js'

export function useSellRow() {
  const { uid, me, flags } = useApp(), open = !!flags.sellers || !!me?.is_admin, [mine, setMine] = useState(false)
  useEffect(() => { let on = true; setMine(false); if (uid && !open) mySeller().then(s => on && setMine(!!s), () => {}); return () => { on = false } }, [uid, open])
  return open || mine
}
