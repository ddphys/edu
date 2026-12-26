// Optional same-tab bridge. The host still owns navigation and the player.
let target
export function openPlayer(ctx, assignment) {
  if (ctx.signal.aborted || ctx.user.role !== 'student' || assignment.studentId !== ctx.user.id) return
  target = {studentId:ctx.user.id, id:assignment.id, version:assignment.version, time:Date.now()}
  ctx.go('student')
}

// HQ can consume this once after the player's fresh /study read.
export function takeFocusAssignment(studentId, assignments) {
  const request = target
  target = undefined
  if (!request || request.studentId !== studentId || Date.now()-request.time > 15000) return
  return assignments.find(a => a.studentId === studentId && a.id === request.id && a.version === request.version)
}
