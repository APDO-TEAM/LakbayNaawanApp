import type { DefaultSession, DefaultJWT } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      role: string
      status: string
    } & DefaultSession["user"]
  }
}

declare module "@auth/core/jwt" {
  interface JWT extends DefaultJWT {
    id?: string
    role?: string
    status?: string
  }
}
