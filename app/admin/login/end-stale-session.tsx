"use client"

import { useEffect } from "react"
import { signOut } from "next-auth/react"

/** Ends the session of an account that was deleted or deactivated (#285), without leaving the sign-in page. */
export function EndStaleSession() {
  useEffect(() => { void signOut({ redirect: false }) }, [])
  return null
}
