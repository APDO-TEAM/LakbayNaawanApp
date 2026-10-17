import QRCode from "qrcode"

export type QRType = "visitor-log" | "feedback"

// Slug-based URLs are the primary format for production QR codes.
// The old ?spot= URLs still work but QR codes now use clean /visit/ and /review/ paths.
export function getQRUrl(slugOrId: string, type: QRType, useSlug = true): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  if (useSlug) {
    if (type === "visitor-log") return `${base}/visit/${slugOrId}`
    return `${base}/review/${slugOrId}`
  }
  // Fallback for ID-based (legacy / admin preview by ID)
  if (type === "visitor-log") return `${base}/scan?spot=${slugOrId}`
  return `${base}/feedback?spot=${slugOrId}`
}

export async function generateQRDataURL(
  slugOrId: string,
  type: QRType
): Promise<string> {
  const url = getQRUrl(slugOrId, type)
  return QRCode.toDataURL(url, {
    width: 400,
    margin: 2,
    color: {
      dark: "#1C1917",
      light: "#FAFAF9",
    },
    errorCorrectionLevel: "M",
  })
}

export async function generateQRBuffer(
  slugOrId: string,
  type: QRType
): Promise<Buffer> {
  const url = getQRUrl(slugOrId, type)
  return QRCode.toBuffer(url, {
    width: 600,
    margin: 3,
    type: "png",
    color: {
      dark: "#1C1917",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  })
}

export function getQRTargetUrl(slugOrId: string, type: QRType): string {
  return getQRUrl(slugOrId, type)
}

export function getPublicVisitUrl(slug: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  return `${base}/visit/${slug}`
}

export function getPublicReviewUrl(slug: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  return `${base}/review/${slug}`
}

// ─── Dining review QR (Revision Report §15) ──────────────────────────────────

export function getDiningReviewUrl(reviewToken: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  return `${base}/dining/review/${reviewToken}`
}

export async function generateDiningReviewQRDataURL(reviewToken: string): Promise<string> {
  return QRCode.toDataURL(getDiningReviewUrl(reviewToken), {
    width: 400,
    margin: 2,
    color: { dark: "#1C1917", light: "#FAFAF9" },
    errorCorrectionLevel: "M",
  })
}

export async function generateDiningReviewQRBuffer(reviewToken: string): Promise<Buffer> {
  return QRCode.toBuffer(getDiningReviewUrl(reviewToken), {
    width: 600,
    margin: 3,
    type: "png",
    color: { dark: "#1C1917", light: "#FFFFFF" },
    errorCorrectionLevel: "M",
  })
}

// ─── Accommodation review QR (Revision Report v2 §4) ─────────────────────────

export function getAccommodationReviewUrl(reviewToken: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  return `${base}/accommodations/review/${reviewToken}`
}

export async function generateReviewQRDataURL(url: string): Promise<string> {
  return QRCode.toDataURL(url, { width: 400, margin: 2, color: { dark: "#1C1917", light: "#FAFAF9" }, errorCorrectionLevel: "M" })
}

export async function generateReviewQRBuffer(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, { width: 600, margin: 3, type: "png", color: { dark: "#1C1917", light: "#FFFFFF" }, errorCorrectionLevel: "M" })
}
