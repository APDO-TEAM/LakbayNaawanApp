"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, CheckCheck, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { markAllReadAction, markNotificationReadAction } from "@/app/admin/(protected)/notifications/actions"
import { NOTIFICATIONS_CHANGED } from "@/lib/utils/notification-links"

function useMark() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<void>) => start(async () => {
    await fn()
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
    router.refresh()
  })
  return [pending, run] as const
}

export function MarkAllReadButton() {
  const [pending, run] = useMark()
  return (
    <Button variant="outline" size="sm" className="rounded-xl" disabled={pending} onClick={() => run(markAllReadAction)}>
      {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCheck className="mr-2 h-4 w-4 text-emerald-600" />}Mark All as Read
    </Button>
  )
}

export function MarkReadButton({ id, title }: { id: string; title: string }) {
  const [pending, run] = useMark()
  return (
    <Button variant="ghost" size="icon" className="h-8 w-8" disabled={pending} onClick={() => run(() => markNotificationReadAction(id))}
      title="Mark as read" aria-label={`Mark "${title}" as read`}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 text-stone-500" />}
    </Button>
  )
}
