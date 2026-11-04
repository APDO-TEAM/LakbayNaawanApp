import { readFileSync, writeFileSync } from "fs"

// Test-only: makes chosen queries fail as if the database connection dropped, so the e2e
// suite can check #154/#155 on demand. Active only when E2E_DB_FAULT_FILE is set and never
// in production. The file holds e.g. [{ "op": "Feedback.create", "when": "after", "times": 1 }]:
// "before" fails without running the query, "after" runs it (the write is saved) and then fails.
// "skip" lets that many matching queries through first.
type Fault = { op: string; when: "before" | "after"; times: number; skip?: number }

const FILE = process.env.NODE_ENV === "production" ? undefined : process.env.E2E_DB_FAULT_FILE

function takeFault(op: string): Fault | null {
  if (!FILE) return null
  let faults: Fault[]
  try {
    faults = JSON.parse(readFileSync(FILE, "utf8"))
  } catch {
    return null
  }
  const f = faults.find((x) => x.op === op && x.times > 0)
  if (!f) return null
  const skipped = (f.skip ?? 0) > 0
  if (skipped) f.skip!--
  else f.times--
  writeFileSync(FILE, JSON.stringify(faults))
  return skipped ? null : f
}

const dropped = () => Object.assign(new Error("Operation has timed out (simulated by E2E_DB_FAULT_FILE)"), { code: "P1008" })

export async function withFaults<T>(model: string | undefined, operation: string, run: () => Promise<T>): Promise<T> {
  const fault = takeFault(`${model}.${operation}`)
  if (!fault) return run()
  if (fault.when === "after") await run()
  throw dropped()
}
