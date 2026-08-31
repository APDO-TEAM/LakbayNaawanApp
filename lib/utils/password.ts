const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"

// Generates a random temporary password for newly created staff accounts —
// avoids visually ambiguous characters (0/O, 1/l/I) since it's read off an email.
export function generateTempPassword(length = 12): string {
  let out = ""
  for (let i = 0; i < length; i++) {
    out += CHARS[Math.floor(Math.random() * CHARS.length)]
  }
  return out
}
