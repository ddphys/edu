# Live physics sheets

Standalone classic script registered with DD. All storage goes through the host. Uses SVG model coordinates on a fixed 720 × 520 viewBox so a stroke has the same position in a thumbnail and on the large sheet. Student ink and staff corrections use separate layers. The parent has read-only access to the linked sheet. No camera, presence service, network requests, or external resources.

Run from modules with Node 24 or equivalent

    node --check sheets/app.js
    node --test sheets/tests.cjs

The tests use a simulated shell, shared transactional store, DOM probes and remote watch notifications. Browser acceptance belongs to HQ. Check file origin persistence, actual pointer capture, layout, dark mode, zoom and cross-tab notification delivery in the host.

Physical model uses uniform straight motion and straight motion with constant acceleration. Original exercises use SI units, one numerical answer each. Duration is elapsed wall time from first student visit through first success, including time away. A help request stays open until the pupil cancels it or a staff member resolves it.


## Editing and recovery

- Local undo retains the last 60 drawing operations per page and editor for this mount. Erasing removes a whole stroke. Clear targets only currently visible stroke IDs on the editable layer. Concurrent additions survive undo.
- A rejected page write stays in the mounted queue and is painted optimistically. Retry before leaving the module. A rejected result is recoverable after remount from the saved attempt, independently of later page saves.
- Only a teacher publishes. The frozen board carries the roster group, task index and in-bounds integer coordinates on both layers. A teacher checks for handwritten signatures before sharing. No pupil or stroke IDs, names, typed answers, timestamps or attempt history are published.
- The module shows the board to the teacher, matching pupils and the g1 assistant for g1. Missing groups, mismatched identity, parent access and older unscoped snapshots are denied. Parent navigation stays under the shell's existing restrictions. The host must separately filter raw reads of sheets/public.board.
- Publishing remains anonymous in the teacher tab. Replacing a board with another group's work closes the previous projection. Staff see a neutral screen until they leave presentation mode. Pupils return to their own sheets.
- Use node sheets/qa.cjs --strict for the peer-owned checks. See handoff.md for run results.
