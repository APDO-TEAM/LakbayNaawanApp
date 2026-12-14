"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { markTourismFeedbackReadAction } from "./actions"

export function MarkRead({ id, all }: { id?: string; all?: boolean }) {
  const router = useRouter()
  const [isPending, start] = useTransition()
  const run = () => start(async () => { await markTourismFeedbackReadAction(all ? "ALL" : [id!]); router.refresh() })
  return all ? (
    <Button variant="outline" size="sm" className="rounded-xl" onClick={run} disabled={isPending}><CheckCheck className="mr-2 h-4 w-4 text-emerald-600" />Mark All as Read</Button>
  ) : (
    <Button variant="ghost" size="sm" className="h-8 rounded-lg text-xs text-stone-500" onClick={run} disabled={isPending}><Check className="mr-1 h-3.5 w-3.5" />Mark as Read</Button>
  )
}
