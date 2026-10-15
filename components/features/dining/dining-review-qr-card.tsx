import { Download, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { generateDiningReviewQRDataURL, getDiningReviewUrl } from "@/lib/services/qr-code.service"

/** Server component: the establishment's review QR to print and display at the counter or tables. */
export async function DiningReviewQRCard({ diningId, reviewToken, name }: { diningId: string; reviewToken: string; name: string }) {
  const dataUrl = await generateDiningReviewQRDataURL(reviewToken)
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold text-stone-900 mb-1"><QrCode className="h-4 w-4 text-stone-500" />Review QR Code</h2>
      <p className="text-xs text-stone-500 mb-4">
        Print this and place it at {name}. Guests scan it to leave a review — reviews can only be submitted through this QR code.
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL, no optimization needed */}
        <img src={dataUrl} alt={`Review QR code for ${name}`} width={160} height={160} className="rounded-xl border border-stone-100" />
        <div className="space-y-2 text-center sm:text-left">
          <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" asChild>
            <a href={`/api/qr/dining?diningId=${diningId}`} download><Download className="mr-1.5 h-4 w-4" />Download QR (PNG)</a>
          </Button>
          <p className="text-[11px] text-stone-400 break-all">{getDiningReviewUrl(reviewToken)}</p>
        </div>
      </div>
    </div>
  )
}
