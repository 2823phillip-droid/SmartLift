#!/bin/sh
# Headless TestFlight upload for Askeo — no Xcode Apple ID session required.
#
# Credentials live in LastPass (secure note LASTPASS_ASC_NOTE_ID) and in
# ~/.appstoreconnect/private_keys/. This script contains NO secrets: the Key ID
# and Issuer ID are identifiers read from the vault, and the private key never
# enters chat, git, or stdout.
#
# Usage: scripts/upload-testflight.sh [path/to/Askeo-1.0-N.xcarchive]
# Env overrides: LASTPASS_ASC_NOTE_ID, ASC_APP_ID, ASC_EXTERNAL_GROUP_ID,
#                ASC_EXPORT_PLIST, ASC_EXPORT_DIR, ASC_ATTACHMENT_ID (defaults to the note's attachment),
#                ASC_SKIP_DISTRIBUTE=1
set -eu

NOTE_ID="${LASTPASS_ASC_NOTE_ID:-4443843193097268278}"
APP_ID="${ASC_APP_ID:-6840795199}"
EXTERNAL_GROUP_ID="${ASC_EXTERNAL_GROUP_ID:-3b336bf1-bc88-4972-b541-7baf09f8168b}"
EXPORT_PLIST="${ASC_EXPORT_PLIST:-/tmp/askeo_export.plist}"
EXPORT_DIR="${ASC_EXPORT_DIR:-/tmp/askeo_export_out}"
KEY_DIR="$HOME/.appstoreconnect/private_keys"
ARCHIVE="${1:-$HOME/Library/Developer/Xcode/Archives/Askeo-1.0-3.xcarchive}"

[ -d "$ARCHIVE" ] || { echo "archive not found: $ARCHIVE" >&2; exit 1; }
[ -f "$EXPORT_PLIST" ] || { echo "export plist not found: $EXPORT_PLIST" >&2; exit 1; }
lpass status >/dev/null 2>&1 || { echo "lpass not logged in (run lpass login)" >&2; exit 1; }

notes=$(lpass show --notes "$NOTE_ID")
key_id=$(printf '%s\n' "$notes" | sed -n 's/^ACTIVE (Admin): Key ID //p' | head -1)
issuer=$(printf '%s\n' "$notes" | sed -n 's/^Issuer ID: //p' | head -1)
[ -n "$key_id" ] && [ -n "$issuer" ] || {
  echo "Key ID / Issuer ID missing from LastPass note $NOTE_ID" >&2; exit 1
}

key="$KEY_DIR/AuthKey_${key_id}.p8"
if [ ! -f "$key" ]; then
  ASC_ATTACHMENT_ID="${ASC_ATTACHMENT_ID:-att-4443843193097268278-69922}"
  echo "==> Restoring private key from LastPass attachment $ASC_ATTACHMENT_ID"
  lpass show "$NOTE_ID" --attach="$ASC_ATTACHMENT_ID" --quiet > "$key"
  chmod 600 "$key"
fi
[ -f "$key" ] || { echo "private key missing: $key" >&2; exit 1; }

echo "==> Uploading $(basename "$ARCHIVE") with key $key_id"
# Timestamp the export so the ASC build can be matched by upload time.
# ASC may report a different build version than the archive's CFBundleVersion,
# so filter[version] can silently match an older VALID build (BUGS.md).
export_started=$(date +%s)
rm -rf "$EXPORT_DIR"
xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportOptionsPlist "$EXPORT_PLIST" \
  -exportPath "$EXPORT_DIR" \
  -allowProvisioningUpdates \
  -authenticationKeyID "$key_id" \
  -authenticationKeyIssuerID "$issuer" \
  -authenticationKeyPath "$key"

[ "${ASC_SKIP_DISTRIBUTE:-0}" = "1" ] && exit 0

# Add the processed build to the external TestFlight group and submit for beta
# review. Subsequent builds of an already-reviewed version are auto-approved.
echo "==> Distributing to external testers"
jwt=$(xcrun altool --generate-jwt --apiKey "$key_id" --apiIssuer "$issuer" 2>&1 \
  | grep -m1 -oE 'eyJ[A-Za-z0-9._-]+' | tr -d '\r\n')
[ -n "$jwt" ] || { echo "could not generate ASC JWT" >&2; exit 1; }
api() { curl -s -H "Authorization: Bearer $jwt" "$@"; }

version=$(plutil -extract ApplicationProperties.CFBundleVersion raw "$ARCHIVE/Info.plist")

# Poll until the upload registers as VALID, matched by upload time (newest
# first, within 5 minutes of the export start). Never re-upload from this
# branch, and never select by CFBundleVersion alone.
build_id=""
i=0
while [ "$i" -lt 24 ]; do
  build_id=$(api "https://api.appstoreconnect.apple.com/v1/builds?filter%5Bapp%5D=$APP_ID&sort=-uploadedDate&limit=15" \
    | python3 -c '
import sys, json, datetime
d = json.load(sys.stdin)
cut = int(sys.argv[1])
for b in d.get("data", []):
    a = b.get("attributes", {}) or {}
    if a.get("processingState") != "VALID":
        continue
    try:
        stamp = datetime.datetime.fromisoformat((a.get("uploadedDate") or "").replace("Z", "+00:00")).timestamp()
    except ValueError:
        continue
    if stamp >= cut - 300:
        print(b["id"])
        break
' "$export_started" 2>/dev/null)
  [ -n "$build_id" ] && break
  i=$((i+1))
  echo "==> uploaded build not visible in ASC yet (poll $i/24); waiting 15s"
  sleep 15
done
[ -n "$build_id" ] || { echo "uploaded build never appeared as VALID in ASC; investigate the upload, do not re-run blindly" >&2; exit 1; }
echo "==> Build $build_id (archive CFBundleVersion $version) is VALID"

api -X POST -H "Content-Type: application/json" \
  -d "{\"data\":[{\"type\":\"builds\",\"id\":\"$build_id\"}]}" \
  "https://api.appstoreconnect.apple.com/v1/betaGroups/$EXTERNAL_GROUP_ID/relationships/builds" >/dev/null

state=""
i=0
while [ "$i" -lt 12 ]; do
  state=$(api "https://api.appstoreconnect.apple.com/v1/builds/$build_id/buildBetaDetail" \
    | python3 -c 'import sys,json; print(json.load(sys.stdin).get("data",{}).get("attributes",{}).get("externalBuildState",""))' 2>/dev/null)
  [ "$state" = "IN_BETA_TESTING" ] && break
  if [ "$state" = "READY_FOR_BETA_SUBMISSION" ]; then
    api -X POST -H "Content-Type: application/json" \
      -d "{\"data\":{\"type\":\"betaAppReviewSubmissions\",\"relationships\":{\"build\":{\"data\":{\"type\":\"builds\",\"id\":\"$build_id\"}}}}}" \
      "https://api.appstoreconnect.apple.com/v1/betaAppReviewSubmissions" >/dev/null
    echo "==> Submitted for beta review"
    break
  fi
  i=$((i+1)); sleep 5
done

# A VALID build plus a 204 group-add is NOT a shipped build: require external
# delivery before exiting 0 so release docs are never written off a false pass.
# BETA_APPROVED is a transient state (beta review approved, distribution still
# landing); re-add the build to the group and poll instead of failing outright.
state=""
j=0
while [ "$j" -lt 12 ]; do
  state=$(api "https://api.appstoreconnect.apple.com/v1/builds/$build_id/buildBetaDetail" \
    | python3 -c 'import sys,json; print(json.load(sys.stdin).get("data",{}).get("attributes",{}).get("externalBuildState",""))')
  [ "$state" = "IN_BETA_TESTING" ] && break
  if [ "$state" = "BETA_APPROVED" ] || [ "$state" = "READY_FOR_BETA_SUBMISSION" ]; then
    api -X POST -H "Content-Type: application/json" \
      -d "{\"data\":[{\"type\":\"builds\",\"id\":\"$build_id\"}]}" \
      "https://api.appstoreconnect.apple.com/v1/betaGroups/$EXTERNAL_GROUP_ID/relationships/builds" >/dev/null
    echo "==> Build approved; re-added to external group (external=$state)"
  fi
  j=$((j+1)); sleep 5
done
sub=$(api "https://api.appstoreconnect.apple.com/v1/betaAppReviewSubmissions?filter%5Bbuild%5D=$build_id" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin).get("data",[]); print(d[0]["attributes"].get("betaReviewState","") if d else "NONE")')
echo "==> Build $version ($build_id) external=$state betaReview=$sub"
[ "$state" = "IN_BETA_TESTING" ] || { echo "build $version NOT delivered to external testers (external=$state)" >&2; exit 1; }
