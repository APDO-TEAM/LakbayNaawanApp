"use client"

import { useRouter } from "next/navigation"
import { ChangePasswordForm } from "./change-password-form"
import { changePasswordAction } from "@/app/manager/(protected)/settings/actions"
import type { ChangePasswordInput } from "@/lib/validations/account.schema"

/** The usual Change Password form; once saved, the Manager Portal opens. */
export function FirstPasswordForm() {
  const router = useRouter()
  async function action(data: ChangePasswordInput) {
    const result = await changePasswordAction(data)
    if (result.success) router.refresh()
    return result
  }
  return <ChangePasswordForm action={action} submitLabel="Set Password and Continue" currentLabel="Temporary password" />
}
