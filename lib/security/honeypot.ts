/**
 * Honeypot spam/bot prevention.
 *
 * Add a hidden field named `_honey` to public forms.
 * Bots that auto-fill all fields will populate it — we reject those submissions.
 * Also check submission timing — under 2 seconds means a bot.
 */

export const HONEYPOT_FIELD = "_honey"
export const MIN_SUBMIT_TIME_MS = 2000 // 2 seconds minimum

export interface HoneypotCheck {
  honeypot?: string
  startTime?: number
}

export function checkHoneypot(data: HoneypotCheck): boolean {
  // If honeypot field has any value, it's a bot
  if (data.honeypot && data.honeypot.trim().length > 0) {
    return false
  }

  // If form was submitted faster than 2 seconds, it's likely a bot
  if (data.startTime !== undefined) {
    const elapsed = Date.now() - data.startTime
    if (elapsed < MIN_SUBMIT_TIME_MS) {
      return false
    }
  }

  return true
}
