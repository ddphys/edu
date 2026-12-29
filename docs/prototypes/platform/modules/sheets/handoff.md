# Sheets · HQ final gate passed 32/32

Verified app.js SHA-256 D3CAB49851F4E80E15C2D2FCB2E52BF604BE650D540E79A17CB02F7D2B4A7A93. No shell, storage API, QA-owned files or other modules changed.

## Final evidence

- 15:46:30 local, Node 24.24.0. node --test sheets/qa.cjs sheets/tests.cjs passed 32/32 with no skips or TODOs. All three scripts passed node --check. Peer qa.cjs 44D204BA500D passed 15/15 under --strict. Module tests.cjs C5AB7D0F22AD passed 17/17.
- The peer suite now checks the intended scope. A g1 publication contains only group, task and geometry. Existing and newly mounted g2 pupils receive neither the control nor the snapshot in the UI. Replacing g1 with g2 retracts g1, blanks the old projector and assistant view, excludes parents and lets g2 open the new board. Reverse replacement and same-group refresh also passed.
- Older QA.md findings for app.js BCD8109B0CAD and the previous qa.cjs C5DEF8E39136 concern prior builds. The superseded both-groups assertion is resolved. These are Node simulations with the real module and mocked host services.

## HQ storage check

The module enforces visibility in the UI. Please confirm that raw reads of sheets/public.board are also filtered in api.get and api.read. Return board:null on denial without dropping unrelated fields. Permit t1, a pupil with matching enrolled group, and a1 only for g1. Deny parents, unknown groups, missing group and mismatches. Keep writes teacher-only. Host enforcement is outside this module and has not been verified here.

## Contract

- One frozen public.board = {group, i, ink:[{p:[[x,y],…]}], red:[{p:[[x,y],…]}]} or null. Group comes from the roster entry for the selected pupil, never navigation parameters. No names, student or stroke IDs, typed fields, attempts or times. Inspect both layers for handwritten identifiers before publishing.
- Preview names the target group for the teacher. Publication stays on the anonymous projection. A replacement for another group retracts the prior view and never switches a live projector across groups. Projectors return to a neutral stop screen until explicit exit. Pupils return to their own sheets. Direct parent mount remains read-only for the linked child with no class board. Parent navigation stays limited by the shell.
- api.go('sheets', {studentId:'s1',page:0}) opens an allowed sheet. Page is optional and zero-based. Staff default to the grid. Assistant only sees g1. Read permitted records via api.read('sheets', id, {}). Check every pages[i].help, including inactive tasks.
- Exercises map to skills [1, 2, 1]. On student mount, recoverResults compares persisted tries to api.results() and retries missing IDs. Reopening twice kept one try and one event. Use tries[].at for original attempt time. A result outage does not stop later ink or drafts. Failed page writes stay in memory until retry or disposal.
- HQ browser checks still needed under file:// at 390 and 1440, both themes. Verify storage filtering, g1/g2 replacement, projection and withdrawal, two-tab ink latency, reload, pointer capture and failed-save navigation.
