import { createElement } from "react"
import {
  Waves, Zap, Landmark, Leaf, Theater, Mountain, Salad, Fish, UtensilsCrossed, Sandwich, ChefHat, BadgeCheck, Ban, Coffee,
  Sun, Moon, Sunrise, MapPin, Tag, type LucideIcon,
} from "lucide-react"

// Icons stored by lucide name on categories and dining tags (Category.icon, DiningTag.icon)
const ICONS: Record<string, LucideIcon> = {
  Waves, Zap, Landmark, Leaf, Theater, Mountain, Salad, Fish, UtensilsCrossed, Sandwich, ChefHat, BadgeCheck, Ban, Coffee,
  Sun, Moon, Sunrise, MapPin,
}

export function NamedIcon({ name, className, style }: { name: string | null | undefined; className?: string; style?: React.CSSProperties }) {
  return createElement((name && ICONS[name]) || Tag, { className, style, "aria-hidden": true })
}
