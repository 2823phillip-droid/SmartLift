- **ASC recovery:** uploads of build 30 and 31 both succeeded locally but produced no ASC row within the script's full poll window (the recurring delayed-registration issue); a redundant-binary check confirmed ASC had build 31. Both rows appeared ~2 hours later as versions 30/31. A distribution-only group-add (204) plus beta submission moved build 31 to `IN_BETA_TESTING`, review `APPROVED`, and it is first in the Askeo External group.

### Build `D-bNdLPf` — 2026-12-31
- **Commits:** `be64411` (tile reorder), deploy version-info, plus the 32 bump.
- **Minified:** YES (949.44 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 31 -> 32; ASC reports **TestFlight build 1.0 (32)**, `51232015-779a-4fd8-9a33-18252cd54f54` (archive CFBundleVersion 32 matches).
- **Archive:** `Askeo-1.0-32.xcarchive`; `index-D-bNdLPf.js` in `Products/Applications/App.app/public/assets/`, `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** Daily Bread tile order is now name → workout type → bulleted Rx; curation App preview mirrors it, with the leftover `group_type` badge and quarter line removed for fidelity. ADR-064 decision 3 patched; contract gate asserts source order in both app and preview. See RELEASE-NOTES.md build 1.0 (32).
- **Verified:** 213 backend / 75 frontend tests, `node --check` on curation JS, `tsc -b`, `npm run build`, `scripts/deploy.py` full pipeline (`/api/version` `be64411`, `/healthz` 200, `cap sync ios`); browser-verified preview order `['Jericho', 'AMRAP 20m', '• ...', '• ...']`; archive bundle matches local synced `index.html`; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> `VALID`, beta submission, `external=IN_BETA_TESTING betaReview=APPROVED`, build 32 first in the Askeo External group (no ASC delay this time).
