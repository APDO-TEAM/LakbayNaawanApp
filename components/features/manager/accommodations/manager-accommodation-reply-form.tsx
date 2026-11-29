"use client"

import { useState, useTransition } from "react"
import { MessageSquareReply, Loader2, X, Check, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { setManagerAccommodationReplyAction } from "@/app/manager/(protected)/accommodations/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { notify } from "@/components/shared/toast"

interface ManagerAccommodationReplyFormProps {
  feedbackId: string
  currentReply: string | null
}

export function ManagerAccommodationReplyForm({ feedbackId, currentReply }: ManagerAccommodationReplyFormProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(currentReply ?? "")
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()

  function handleSave() {
    startTransition(async () => {
      notify(await setManagerAccommodationReplyAction(feedbackId, text.trim() || null), "Changes saved successfully.")
      setOpen(false)
    })
  }

  async function handleRemove() {
    if (!(await confirm({ title: "Delete your reply?", description: "Your public reply to this review will be removed.", confirmLabel: "Delete Reply", tone: "danger" }))) return
    startTransition(async () => {
      notify(await setManagerAccommodationReplyAction(feedbackId, null), "Changes saved successfully.")
      setText("")
      setOpen(false)
    })
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-7 px-2 text-xs text-sky-600 hover:bg-sky-50 hover:text-sky-700 rounded-lg"
      >
        {currentReply ? (
          <><Pencil className="h-3 w-3 mr-1" />Edit Reply</>
        ) : (
          <><MessageSquareReply className="h-3 w-3 mr-1" />Reply</>
        )}
      </Button>
    )
  }

  return (
    <div className="mt-2 space-y-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write your response as the establishment…"
        rows={3}
        className="text-sm resize-none rounded-xl"
        autoFocus
        maxLength={500}
      />
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          className="h-7 px-3 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={handleSave}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <><Check className="h-3 w-3 mr-1" />Save</>}
        </Button>
        {currentReply && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-3 text-xs rounded-lg text-red-500 hover:bg-red-50"
            onClick={handleRemove}
            disabled={isPending}
          >
            Remove
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-3 text-xs rounded-lg"
          onClick={() => { setOpen(false); setText(currentReply ?? "") }}
          disabled={isPending}
        >
          <X className="h-3 w-3" />
        </Button>
        <span className="text-xs text-stone-400 ml-auto">{text.length}/500</span>
      </div>
    </div>
  )
}
