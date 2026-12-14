import { isConnectionLost } from "@/lib/db/retry"

export const CONNECTION_LOST_MESSAGE = "Not saved — the connection was lost for a moment. Please try again."

/**
 * Wraps a server action that returns { success, error }. When it fails because the database
 * connection dropped, the form gets a clear message and keeps what the user typed, instead
 * of the page-wide "Something went wrong" (production hides a thrown error's reason) (#154).
 * Every other error is thrown as before, and redirect()/notFound() pass through untouched.
 */
export function friendlyDbErrors<A extends unknown[], R extends { success: boolean }>(action: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R | { success: false; error: string }> => {
    try {
      return await action(...args)
    } catch (err) {
      if (!isConnectionLost(err)) throw err
      console.error(`[db] ${action.name.replace(/^_/, "") || "action"} failed: the connection was lost`, err instanceof Error ? err.message.split("\n").filter(Boolean).pop() : err)
      return { success: false, error: CONNECTION_LOST_MESSAGE }
    }
  }
}
