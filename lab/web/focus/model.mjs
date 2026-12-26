// Use only the host's public assignment state. Issuance also sets updatedAt.
export function started({state:s}) {
  return s.errors > 0 || s.hintsUsed > 0 || !!s.tried?.length || !!s.okParts?.some(Boolean) || s.lockUntil > 0
}

export function overview(assignments, studentId, pin, now = Date.now()) {
  const rows = assignments.filter(a => a.studentId === studentId)
  const pending = rows.filter(a => a.state.status === 'pending')
  const deferred = rows.filter(a => a.state.status === 'skipped')
  const solved = rows.filter(a => a.state.status === 'correct')
  const available = pending.filter(a => !(a.state.lockUntil > now))
  const recent = (a,b) => b.updatedAt - a.updatedAt || a.id - b.id
  const pinned = [...pending, ...deferred].find(a => a.id === pin)
  const next = pinned ?? available.filter(started).sort(recent)[0] ?? available[0]
    ?? deferred.toSorted(recent)[0] ?? pending[0]
  return {rows, next, pinned, pending, deferred, solved, days: week(solved, now)}
}

function week(solved, now) {
  const today = new Date(now)
  const offset = (today.getDay()+6)%7
  // Local calendar arithmetic keeps midnight boundaries through daylight saving.
  const dates = Array.from({length:8}, (_,i) =>
    new Date(today.getFullYear(),today.getMonth(),today.getDate()-offset+i))
  return dates.slice(0,7).map((date,i) => ({
    date, today:i===offset, future:i>offset,
    count:solved.filter(a => a.updatedAt >= date && a.updatedAt < dates[i+1] && a.updatedAt <= now).length
  }))
}

export function filterRows(rows, status, topic) {
  return rows.filter(a => (!status || a.state.status===status) && (!topic || a.task.topic===topic))
}
