import { MAX_BYTES, jsonBytes } from './model.mjs'

// One immutable in-flight snapshot and at most one newer snapshot. Keep the
// latest edit when a reply fails, even if it belongs to another page.
export function createWriter(save, notify, interval = 450) {
  let pending = null
  let sending = false
  let failure = null
  let bytes = 0
  let timer = null
  let stopped = false

  function state() {
    return {
      dirty: sending || pending !== null,
      sending,
      problem: failure === 'conflict' ? failure : bytes > MAX_BYTES ? 'size' : failure,
      bytes
    }
  }

  function cancelTimer() {
    clearTimeout(timer)
    timer = null
  }

  async function flush() {
    cancelTimer()
    if (stopped || sending || pending === null || state().problem) return
    const snapshot = pending
    pending = null
    sending = true
    try {
      await save(JSON.parse(snapshot))
    } catch (error) {
      if (stopped) return
      pending ??= snapshot
      failure = error?.status === 409 ? 'conflict' : 'error'
      cancelTimer()
    } finally {
      sending = false
    }
    if (stopped) return
    if (!timer && pending !== null && !state().problem) return flush()
    notify(state())
  }

  function stage(book, immediate = false) {
    if (stopped) return
    pending = JSON.stringify(book)
    bytes = jsonBytes(pending)
    notify(state())
    if (state().problem) return cancelTimer()
    if (immediate) return flush()
    // Save during continuous typing too. Further edits replace the snapshot.
    timer ??= setTimeout(flush, interval)
  }

  function retry() {
    if (stopped || state().problem !== 'error') return
    failure = null
    notify(state())
    return flush()
  }

  function stop() {
    stopped = true
    cancelTimer()
    pending = null
  }

  return { state, stage, flush, retry, stop }
}
