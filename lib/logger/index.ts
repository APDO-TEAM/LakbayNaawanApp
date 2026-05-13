type LogLevel = "debug" | "info" | "warn" | "error"

interface LogMeta {
  [key: string]: unknown
}

function formatMessage(level: LogLevel, message: string, meta?: LogMeta): string {
  const timestamp = new Date().toISOString()
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : ""
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`
}

const isDev = process.env.NODE_ENV !== "production"
const isSilent = process.env.NODE_ENV === "test"

export const logger = {
  debug(message: string, meta?: LogMeta) {
    if (isSilent || !isDev) return
    console.debug(formatMessage("debug", message, meta))
  },

  info(message: string, meta?: LogMeta) {
    if (isSilent) return
    console.info(formatMessage("info", message, meta))
  },

  warn(message: string, meta?: LogMeta) {
    if (isSilent) return
    console.warn(formatMessage("warn", message, meta))
  },

  error(message: string, error?: unknown, meta?: LogMeta) {
    if (isSilent) return
    const errorMeta: LogMeta = { ...meta }
    if (error instanceof Error) {
      errorMeta.errorMessage = error.message
      if (isDev) errorMeta.stack = error.stack
    } else if (error !== undefined) {
      errorMeta.error = String(error)
    }
    console.error(formatMessage("error", message, errorMeta))

    // Hook for external monitoring (Sentry, Datadog, etc.)
    if (typeof captureException !== "undefined") {
      try { captureException(error) } catch { /* ignore */ }
    }
  },
}

// Stub for external error monitoring integration
declare function captureException(error: unknown): void
