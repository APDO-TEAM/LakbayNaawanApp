import type { Metadata } from "next"
import { Settings } from "lucide-react"

export const metadata: Metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 mb-6">
        <Settings className="h-8 w-8 text-stone-400" />
      </div>
      <h1 className="text-2xl font-bold text-stone-900 mb-2">Settings</h1>
      <p className="text-stone-500 max-w-sm">Account and platform settings.</p>
      <p className="mt-4 text-xs text-stone-400 bg-stone-100 rounded-full px-4 py-1.5">Coming in Phase 3</p>
    </div>
  )
}
