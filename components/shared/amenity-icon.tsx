import { createElement } from "react"
import {
  Wifi, Anchor, UtensilsCrossed, Toilet, ParkingCircle, Waves, Car, ShowerHead, Snowflake, Tv, Coffee,
  Utensils, Bath, Dumbbell, BedDouble, Shirt, Check, type LucideIcon,
} from "lucide-react"

// Amenity.icon stores a lucide icon name (e.g. "Wifi"); only these are bundled.
const AMENITY_ICONS: Record<string, LucideIcon> = {
  Wifi, Anchor, UtensilsCrossed, Toilet, ParkingCircle, Waves, Car, ShowerHead, Snowflake, Tv, Coffee,
  Utensils, Bath, Dumbbell, BedDouble, Shirt,
}

export function AmenityIcon({ icon, className }: { icon: string | null | undefined; className?: string }) {
  return createElement((icon && AMENITY_ICONS[icon]) || Check, { className, "aria-hidden": true })
}
