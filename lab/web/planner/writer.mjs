const maxBytes = 128 * 1024

// At most one save in flight. Preserve the latest full snapshot on failure.
// A conflict stays paused until the user explicitly reloads the saved version.
export function createWriter(save, report) {
  let pending, running, failure

  function flush() {
    if (running) return running
    if (failure || !pending) return Promise.resolve(!failure)
    report('saving')
    running = Promise.resolve().then(async () => {
      while (pending) {
        const snapshot = pending
        pending = null
        try {
          if (new TextEncoder().encode(JSON.stringify(snapshot)).length > maxBytes) {
            throw Object.assign(new RangeError('Plan too large'), { status: 413 })
          }
          await save(snapshot)
        } catch (error) {
          failure = error || new Error('Save failed')
          pending ||= snapshot
          break
        }
      }
      running = null
      report(failure ? 'failed' : 'saved', failure)
      return !failure
    })
    return running
  }

  return {
    push(plan) {
      pending = structuredClone(plan)
      return flush()
    },
    retry() {
      if (failure?.status !== 409) failure = null
      return flush()
    },
    flush
  }
}
