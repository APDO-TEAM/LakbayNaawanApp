#!/bin/bash
# Full evidence e2e run: throwaway manager fixtures (#43, #20/#46, #24), a fresh
# dev server (resets the login limiter), every test, then every cleanup — also
# after a failed run. Usage: tests/e2e/support/e2e-full.sh <evidence-dir>
export PATH=/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:$PATH
cd "$(dirname "$0")/../../.."
SUP=tests/e2e/support
LOG=${TMPDIR:-/tmp}/naawan-dev.log
# Simulated dropped connections for #154/#155 (empty = none)
export E2E_DB_FAULT_FILE=${TMPDIR:-/tmp}/naawan-db-fault.json
# The suite signs in more than 5 times in 15 minutes from this machine (production keeps the limit of 5)
export E2E_LOGIN_LIMIT=200
echo '[]' > $E2E_DB_FAULT_FILE
run_ts() { cp $SUP/$1.ts scripts/_x.ts; npx tsx --env-file=.env.local scripts/_x.ts $2 2>&1 | grep -v prisma:query | tail -1; rm -f scripts/_x.ts; }
for f in fixture43 fixture20 fixture24 fixture99; do run_ts $f create; done
SMTP_HOST= run_ts fixture136 create
run_ts fixture166 create
run_ts cleanup134
kill $(lsof -tiTCP:3000 -sTCP:LISTEN) 2>/dev/null
(nohup pnpm dev > $LOG 2>&1 &)
for i in $(seq 1 60); do curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/ 2>/dev/null | grep -q 200 && break; /bin/sleep 2; done
# Compile every page first (signed in), so no test waits on a first-time compile
E2E_SPOT_MANAGER_EMAIL=e2e.spot.manager@lakbaynaawan.test E2E_SPOT_MANAGER_PASSWORD=E2eSpotPass1 node $SUP/warmup.mjs | tail -1
rm -rf test-results
E2E_MULTI_MANAGER_EMAIL=e2e.multi.manager@lakbaynaawan.test E2E_MULTI_MANAGER_PASSWORD=E2eMultiPass1 \
E2E_SPOT_MANAGER_EMAIL=e2e.spot.manager@lakbaynaawan.test E2E_SPOT_MANAGER_PASSWORD=E2eSpotPass1 \
E2E_STAY_MANAGER_EMAIL=e2e.stay.manager@lakbaynaawan.test E2E_STAY_MANAGER_PASSWORD=E2eStayPass1 \
E2E_NOTIF_FIXTURE=1 E2E_ACCOUNT_FIXTURE=1 E2E_FARE_FIXTURE=1 E2E_FIXTURES=$PWD/$SUP/fixtures EVIDENCE_DIR=${1:-${TMPDIR:-/tmp}/naawan-evidence} caffeinate -dimsu npx playwright test --reporter=line 2>&1 | grep -E "^\s+[0-9]+ (passed|failed|flaky|skipped|did not run)|^\s+\[chromium\]|^\s+[0-9]+\) "
for f in cleanup165 cleanup134 cleanup12 cleanup48 cleanup52 cleanupReviews cleanupActivities cleanupEventAds cleanupVisitors; do run_ts $f; done
for f in fixture43 fixture20 fixture24 fixture99; do run_ts $f; done
ls test-results 2>/dev/null && grep -h -A8 "Error details" test-results/*/error-context.md 2>/dev/null | head -12
run_ts fixture136
echo '[]' > $E2E_DB_FAULT_FILE
run_ts fixture166
