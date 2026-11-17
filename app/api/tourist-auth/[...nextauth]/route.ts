import { touristHandlers } from "@/lib/auth/tourist-auth"

// Tourist Account session endpoints (#193), separate from the staff portal's /api/auth
export const { GET, POST } = touristHandlers
