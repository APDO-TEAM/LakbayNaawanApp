/**
 * Lightweight in-memory rate limiter.
 * For production, swap the store with Redis/Upstash by replacing LimitStore.
 */

interface RateLimitEntry {
  count: number
  resetAt: number
}

// Module-level map — persists across requests in a single Node.js process.
// In serverless (e.g. Vercel), each instance has its own map; use Upstash for shared state.
const store = new Map<string, RateLimitEntry>()

// Periodically prune expired entries (every 5 minutes)
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of store) {
      if (entry.resetAt < now) store.delete(key)
    }
  }, 5 * 60 * 1000)
}

export interface RateLimitConfig {
  windowMs: number  // time window in ms
  max: number       // max requests per window
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
}

export function rateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now()
  const key = identifier

  const existing = store.get(key)

  if (!existing || existing.resetAt < now) {
    // New window
    const resetAt = now + config.windowMs
    store.set(key, { count: 1, resetAt })
    return { allowed: true, remaining: config.max - 1, resetAt }
  }

  if (existing.count >= config.max) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt }
  }

  existing.count += 1
  return { allowed: true, remaining: config.max - existing.count, resetAt: existing.resetAt }
}

/** Whether `identifier` is already at its limit, without counting this call. */
export function isRateLimited(identifier: string, config: RateLimitConfig): { limited: boolean; resetAt: number } {
  const e = store.get(identifier)
  if (!e || e.resetAt < Date.now()) return { limited: false, resetAt: 0 }
  return { limited: e.count >= config.max, resetAt: e.resetAt }
}

/** Forgets `identifier`'s count (e.g. after a successful sign-in). */
export function clearRateLimit(identifier: string) {
  store.delete(identifier)
}

// The e2e suite signs in many accounts from one machine within 15 minutes; a dev server may raise
// the login limit with E2E_LOGIN_LIMIT. Production always keeps 5.
const E2E_LOGIN_LIMIT = process.env.NODE_ENV === "production" ? 0 : Number(process.env.E2E_LOGIN_LIMIT) || 0

// Preset configurations
export const RATE_LIMITS = {
  /** QR visitor log submissions: 10 per IP per 10 minutes */
  QR_SUBMISSION: { windowMs: 10 * 60 * 1000, max: 10 },
  /** QR feedback submissions: 5 per IP per 10 minutes */
  FEEDBACK_SUBMISSION: { windowMs: 10 * 60 * 1000, max: 5 },
  /** Forgot password (#191): 5 code requests or reset attempts per IP per 15 minutes */
  PASSWORD_RESET: { windowMs: 15 * 60 * 1000, max: E2E_LOGIN_LIMIT || 5 },
  /** Login attempts: 5 per IP per 15 minutes */
  /**
   * Wrong passwords per email from one network: 5 per 15 minutes. Only failures count, so staff who share a
   * network (e.g. the tourism office or a campus Wi-Fi) don't lock each other out by signing in correctly.
   */
  LOGIN_ATTEMPT: { windowMs: 15 * 60 * 1000, max: E2E_LOGIN_LIMIT || 5 },
  /** Wrong passwords from one network across all emails (guessing many accounts): 30 per 15 minutes */
  LOGIN_ATTEMPT_PER_NETWORK: { windowMs: 15 * 60 * 1000, max: E2E_LOGIN_LIMIT || 30 },
  /** Saving itineraries without an account (#241): 30 per IP per 10 minutes */
  SAVE_ITINERARY: { windowMs: 10 * 60 * 1000, max: 30 },
  /** Export endpoint: 10 per IP per hour */
  EXPORT: { windowMs: 60 * 60 * 1000, max: 10 },
  /** Registration photo uploads: 20 per IP per 10 minutes */
  APPLICATION_PHOTO: { windowMs: 10 * 60 * 1000, max: 20 },
  /** Optional review photos: 25 per IP per 10 minutes (5 photos × a few services) */
  REVIEW_PHOTO: { windowMs: 10 * 60 * 1000, max: 25 },
  /** Password / email changes (current-password checks, code requests): 5 per user per 15 minutes */
  ACCOUNT_CHANGE: { windowMs: 15 * 60 * 1000, max: 5 },
  /** Email-change code entry: 5 wrong guesses per user per 15 minutes */
  EMAIL_CODE_ATTEMPT: { windowMs: 15 * 60 * 1000, max: 5 },
} as const

/**
 * Extract a stable identifier from the request.
 * Uses X-Forwarded-For when behind a proxy, falls back to a generic key.
 */
export function getClientId(
  req: { headers?: { get?: (k: string) => string | null } },
  prefix: string
): string {
  const headers = req.headers
  const forwardedFor =
    headers?.get?.("x-forwarded-for") ??
    headers?.get?.("x-real-ip") ??
    "unknown"
  const ip = forwardedFor.split(",")[0].trim()
  return `${prefix}:${ip}`
}
