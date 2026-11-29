"use client"

import { useState, useTransition } from "react"
import type { EmailStatus } from "@/lib/services/email.service"
import { useRouter } from "next/navigation"
import {
  Loader2, CheckCircle2, XCircle, FileText, ExternalLink,
  AlertCircle, Mail, RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { credentialsSentText } from "@/components/features/admin/shared/credentials-email-notice"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  approveApplicationAction,
  rejectApplicationAction,
  retryCredentialsEmailAction,
  getPermitViewUrlAction,
  markUnderReviewAction,
} from "@/app/admin/(protected)/applications/actions"
import type { ApplicationStatus } from "@prisma/client"
import { toast } from "@/components/shared/toast"

interface ApplicationReviewPanelProps {
  id: string
  status: ApplicationStatus
  businessPermitKey: string
  managerCredentialsEmailSent: boolean
  /** The manager's registered email — where the credentials go (#356) */
  applicantEmail: string
}

export function ApplicationReviewPanel({ id, status, businessPermitKey, managerCredentialsEmailSent, applicantEmail }: ApplicationReviewPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [approveResult, setApproveResult] = useState<{
    managerCredentials: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" } | null
    linkedExistingManager: boolean
  } | null>(null)
  // The last Resend's outcome, said exactly (#356)
  const [retryResult, setRetryResult] = useState<{ sent: boolean; error?: string; delivery?: "accepted" | "delivered" } | null>(null)
  const [permitError, setPermitError] = useState<string | null>(null)
  const [isLoadingPermit, startLoadPermit] = useTransition()

  function handleMarkUnderReview() {
    startTransition(async () => {
      await markUnderReviewAction(id)
      router.refresh()
    })
  }

  async function handleApprove() {
    const ok = await confirm({
      title: "Approve this application?",
      description: "The establishment is created and activated, and the applicant is notified.",
      confirmLabel: "Approve Application",
    })
    if (!ok) return
    setError(null)
    startTransition(async () => {
      const result = await approveApplicationAction(id)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Approved successfully.")
      setApproveResult(result.data)
      router.refresh()
    })
  }

  function handleReject() {
    setError(null)
    startTransition(async () => {
      const result = await rejectApplicationAction(id, { reason })
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Rejected successfully.")
      setRejectOpen(false)
      router.refresh()
    })
  }

  function handleRetryEmail() {
    setError(null)
    startTransition(async () => {
      setRetryResult(null)
      const result = await retryCredentialsEmailAction(id)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Saved successfully.")
      setRetryResult(result.data)
      router.refresh()
    })
  }

  function handleViewPermit() {
    setPermitError(null)
    startLoadPermit(async () => {
      const result = await getPermitViewUrlAction(businessPermitKey)
      if (!result.success) {
        setPermitError(result.error)
        return
      }
      window.open(result.data.url, "_blank", "noopener,noreferrer")
    })
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-3">
        <h2 className="font-semibold text-stone-900">Business Permit</h2>
        <p className="text-xs text-stone-500">
          Stored privately — only authorized personnel can view it, via a link that expires in 10 minutes.
        </p>
        <Button variant="outline" className="rounded-xl" onClick={handleViewPermit} disabled={isLoadingPermit}>
          {isLoadingPermit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
          View Business Permit
          <ExternalLink className="ml-2 h-3.5 w-3.5" />
        </Button>
        {permitError && <p className="text-xs text-red-600">{permitError}</p>}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {approveResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
          <p className="text-sm font-semibold text-emerald-800">Application Approved</p>
          {approveResult.linkedExistingManager ? (
            <p className="text-xs text-emerald-700">
              Linked to the applicant&apos;s existing manager account — no new credentials needed.
            </p>
          ) : approveResult.managerCredentials ? (
            <div className="text-xs text-emerald-700 space-y-1">
              <p>
                New manager account created for <strong>{approveResult.managerCredentials.email}</strong>.
              </p>
              <p className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {approveResult.managerCredentials.emailStatus === "sent"
                  ? credentialsSentText(approveResult.managerCredentials.email, approveResult.managerCredentials.emailDelivery)
                  : approveResult.managerCredentials.emailStatus === "not-configured"
                    ? "Email isn't set up on the server (Resend or SMTP settings missing) — share the temporary password directly."
                    : `Email failed to send${approveResult.managerCredentials.emailError ? ` (${approveResult.managerCredentials.emailError})` : ""} — use Resend below, or share the temporary password directly.`}
              </p>
              {!approveResult.managerCredentials.emailSent && (
                <p className="font-mono bg-emerald-100 rounded px-2 py-1 inline-block">
                  Temp password: {approveResult.managerCredentials.tempPassword}
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}

      {status === "APPROVED" && (
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-stone-900">Manager Credentials Email</p>
              <p className="text-xs text-stone-500">Sent to the manager&apos;s registered email: <strong className="text-stone-700">{applicantEmail}</strong></p>
              <p role="status" aria-label="Credentials email status" className={`text-xs ${(retryResult ? retryResult.sent : managerCredentialsEmailSent) ? "text-emerald-700" : "text-red-700"}`}>
                {retryResult
                  ? retryResult.sent
                    ? credentialsSentText(applicantEmail, retryResult.delivery)
                    : `Not sent${retryResult.error ? `: ${retryResult.error}` : "."} A new temporary password was made; try Resend again.`
                  : managerCredentialsEmailSent
                    ? "Last attempt: accepted by the mail server for delivery."
                    : "Last attempt: not sent or failed. Use Resend."}
              </p>
            </div>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={handleRetryEmail} disabled={isPending}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" />
              Resend
            </Button>
          </div>
        </div>
      )}

      {(status === "PENDING" || status === "UNDER_REVIEW") && (
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-3">
          <h2 className="font-semibold text-stone-900">Decision</h2>
          {status === "PENDING" && (
            <Button variant="outline" className="w-full rounded-xl" onClick={handleMarkUnderReview} disabled={isPending}>
              Mark as Under Review
            </Button>
          )}
          {/* Stacked: the card is narrow and the labels are long */}
          <div className="flex flex-col-reverse gap-2">
            <Button
              className="h-11 w-full rounded-xl bg-red-600 hover:bg-red-700 text-white"
              onClick={() => setRejectOpen(true)}
              disabled={isPending}
            >
              <XCircle className="mr-2 h-4 w-4" />
              Reject Application
            </Button>
            <Button
              className="h-11 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleApprove}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
              Approve Application
            </Button>
          </div>
        </div>
      )}


      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject Application</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason for rejection</Label>
            <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why this application is being rejected…" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleReject} disabled={isPending || reason.trim().length < 5} className="bg-red-600 hover:bg-red-700 text-white">
              {isPending ? "Rejecting…" : "Reject Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
