// Safe.jsx — one broken screen never takes the whole app down, and we hear about it.
import { Component } from 'react'
import { logError } from './db/errors'
export default class Safe extends Component {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e) { logError(e, this.props.where) }
  render() {
    if (!this.state.bad) return this.props.children
    return (
      <div role="alert" className="h-full min-h-60 grid place-content-center justify-items-center gap-4 p-8 text-center bg-bg text-ink">
        <p className="text-t4 font-bold">That one is on us.</p>
        <p className="text-ui text-soft">Something broke on this screen. Your account is fine.</p>
        <button type="button" className="btn btn-md btn-outline" onClick={() => location.reload()}>Open it again</button>
      </div>)
  }
}
