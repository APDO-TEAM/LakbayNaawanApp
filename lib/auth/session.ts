import { auth } from "@/lib/auth/auth"

export async function getSession() {
  return auth()
}
