import {
  Waves, Mountain, TreePine, Fish, Camera, Tent, Bike, UtensilsCrossed, Sun, Footprints, Ship, Sparkles,
  Landmark, Binoculars, Flame, Music, type LucideIcon,
} from "lucide-react"

/** Icons the Tourism Admin can pick for an official activity (stored by key in Activity.icon). */
export const ACTIVITY_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  swimming: { label: "Swimming", icon: Waves },
  hiking: { label: "Hiking / Mountain", icon: Mountain },
  nature: { label: "Nature / Forest", icon: TreePine },
  fishing: { label: "Fishing / Marine", icon: Fish },
  photography: { label: "Photography / Sightseeing", icon: Camera },
  camping: { label: "Camping", icon: Tent },
  biking: { label: "Biking", icon: Bike },
  food: { label: "Food / Picnic", icon: UtensilsCrossed },
  relaxation: { label: "Relaxation / Beach", icon: Sun },
  walking: { label: "Walking / Trail", icon: Footprints },
  boating: { label: "Boating / Island hopping", icon: Ship },
  heritage: { label: "Heritage / Culture", icon: Landmark },
  birdwatching: { label: "Bird watching", icon: Binoculars },
  bonfire: { label: "Bonfire / Night", icon: Flame },
  festival: { label: "Festival / Music", icon: Music },
  other: { label: "Other", icon: Sparkles },
}

export function activityIcon(key: string | null | undefined): LucideIcon {
  return (key && ACTIVITY_ICONS[key]?.icon) || Sparkles
}
