# Verification record

Windows, Node 24.24.0, desktop Chrome 160. The pilot branches from `d633d7d`. All data for write tests was fictional. Public checks used a new signed-out profile, with writes blocked.

| Scope | Evidence | Boundary |
| --- | --- | --- |
| Existing platform | Clean install, 324 tests, production build and 772 walkthrough checks passed | Existing bundle warning above 500 kB. Used installed Chrome through Playwright. |
| Public availability | Homepage and formula reference each returned HTTP 200 with rendered content | One point in time. No public writes, authentication tests or uptime claim. |
| Local pilot | 389 Node tests passed including Chrome account, bank, two-tab and section tests | Includes release gates, file recovery, configuration and all 40 formula examples. |
| Visual checks | 24 registered sections. Theme and width audit covered 186 samples at 320, 768 and 1280 CSS pixels with no outstanding automated flags | Separate Chrome walkthrough captured each module, the solved task and both export views. Browser emulation only. |
| Concurrent writes | One and four writer trials used the same 24 fictional students and five assignments each. Each kept 120 attempts after 120 retries and reopen | No throughput or latency guarantee for a future host. |
| Recovery | Tested restore to a fresh destination. `restore-reset` removed both roles’ credentials, sessions and tickets while preserving homework history | Plain restore can reactivate a snapshot password. Off-host recovery remains untested. |

## Optional fixes for the original site

These changes remain separate from the pilot. The local review kit includes two independent patches. Both apply cleanly to the base. Rehearsals used the previous `2607df7` snapshot before English-only updates.

- **Keyboard** corrected focus containment, dismissal and return in mobile homework and settings. The original failed 11 of 118 checks. The patched copy passed all 118, 39 extra scenarios and 324 unit tests. Reversal restored both source files byte for byte. Recheck the sheet after adding controls. See [modal focus guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
- **Formula editor** imported Prism Core for the local grammar. Entry JavaScript fell from 129,201 to 125,102 gzip bytes under the same build and compression settings. Four cards and eight edge cases matched. Revisit if another syntax grammar becomes necessary.

## Recheck before integration

Repeat the [local suite](../README.md) on each selected subset. Exercise fresh, expired and replaced invitation links, answer retries after a lost reply, edits after assignment, hidden XP, unsaved notes and recovery. Keep the original browser course separate until a migration preserves its assets and question types. Test assistive technology, physical devices, printed worksheets and actual study outcomes before making wider claims.