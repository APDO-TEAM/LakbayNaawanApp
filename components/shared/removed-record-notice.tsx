import { Info } from "lucide-react"

/** Shown instead of an error page when a notification points to a record that was removed (Revision Report v4 §6). */
export function RemovedRecordNotice({ what }: { what: string }) {
  return (
    <p role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      The {what} from this notification is no longer available. It may have been removed. Showing the full list instead.
    </p>
  )
}
