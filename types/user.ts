export type UserRole = "TOURIST" | "MANAGER" | "ADMIN"
export type UserStatus = "ACTIVE" | "INACTIVE" | "BANNED"

export interface UserProfile {
  id: string
  name: string | null
  email: string
  image: string | null
  role: UserRole
  status: UserStatus
  phone: string | null
  bio: string | null
  createdAt: Date
}
