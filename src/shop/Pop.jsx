// Pop.jsx — a sheet that belongs to one page (its code stays in that page's file). Same Sheet as everywhere: it covers the app, the phone's Back closes it.
//   {open && <Pop onClose={() => setOpen(false)}>{close => <Sheet title=".." onClose={close}>..</Sheet>}</Pop>}
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import * as router from '../router'

export default function Pop({ onClose, children }) {
  const done = useRef(onClose); done.current = onClose
  const box = document.querySelector('[data-content]')
  useEffect(() => {
    const behind = box?.firstElementChild, had = behind?.inert; router.pushLayer(); if (behind) behind.inert = true
    return () => { if (behind) behind.inert = !!had }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { if (router.hasLayer()) router.popLayer(); done.current() }
  return box ? createPortal(children(close), box) : null
}
