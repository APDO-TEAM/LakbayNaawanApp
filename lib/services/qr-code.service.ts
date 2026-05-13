import QRCode from "qrcode"

export type QRType = "visitor-log" | "feedback"

function getQRUrl(spotId: string, type: QRType): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  if (type === "visitor-log") return `${base}/scan?spot=${spotId}`
  return `${base}/feedback?spot=${spotId}`
}

export async function generateQRDataURL(
  spotId: string,
  type: QRType
): Promise<string> {
  const url = getQRUrl(spotId, type)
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
  spotId: string,
  type: QRType
): Promise<Buffer> {
  const url = getQRUrl(spotId, type)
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

export function getQRTargetUrl(spotId: string, type: QRType): string {
  return getQRUrl(spotId, type)
}
