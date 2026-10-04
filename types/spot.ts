export type SpotStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED"

export interface SpotImage {
  id: string
  url: string
  alt: string | null
  order: number
}

export interface SpotAmenity {
  id: string
  name: string
  icon: string | null
}

export interface SpotActivity {
  id: string
  name: string
  icon: string | null
}

export interface SpotFareRate {
  id: string
  label: string
  amount: number
  description: string | null
}

export interface SpotCategory {
  id: string
  name: string
  icon: string | null
  color: string
}

export interface TouristSpotCard {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  address: string
  barangay: string | null
  entryFee: number | null
  rating: number
  reviewCount: number
  visitCount: number
  status: SpotStatus
  category: SpotCategory | null
  isCertified: boolean
}

export interface TouristSpotDetail extends TouristSpotCard {
  description: string
  lat: number
  lng: number
  openingTime: string | null
  closingTime: string | null
  contactPhone: string | null
  contactEmail: string | null
  website: string | null
  images: SpotImage[]
  amenities: SpotAmenity[]
  activities: SpotActivity[]
  fareRates: SpotFareRate[]
}
