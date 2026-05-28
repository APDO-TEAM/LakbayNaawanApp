import { Printer, MapPin, QrCode, Info } from "lucide-react"

export function QRInstructions() {
  return (
    <div className="bg-sky-50 rounded-2xl border border-sky-200 p-6">
      <div className="flex items-center gap-2 mb-4">
        <Info className="h-5 w-5 text-sky-600" />
        <h3 className="font-semibold text-sky-800">Display Instructions</h3>
      </div>
      <ul className="space-y-3 text-sm text-sky-700">
        <li className="flex items-start gap-2">
          <Printer className="h-4 w-4 mt-0.5 shrink-0 text-sky-500" />
          <span>Download and print each QR code at a minimum of 10cm × 10cm for easy scanning.</span>
        </li>
        <li className="flex items-start gap-2">
          <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-sky-500" />
          <span>
            Place the <strong>Visitor Log QR</strong> at the entrance or ticketing area.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <QrCode className="h-4 w-4 mt-0.5 shrink-0 text-sky-500" />
          <span>
            Place the <strong>Feedback QR</strong> at the exit or information board.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Info className="h-4 w-4 mt-0.5 shrink-0 text-sky-500" />
          <span>Laminate the printed QR codes to protect them from weather and handling.</span>
        </li>
      </ul>
    </div>
  )
}
