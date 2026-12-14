import { cn } from "@/lib/utils"

/**
 * Tropical decorations for the Home page sections below the hero
 * (Revision Report v2 §9.5 concept): palm fronds, broad leaves, soft waves,
 * a torn-paper edge. Plain SVG — no image assets.
 */

/** A palm frond: a curved stem with tapering leaflets on both sides. */
export function PalmFrond({ className, flip = false }: { className?: string; flip?: boolean }) {
  // Stem: quadratic curve from bottom-left (10,290) to top-right (290,30), control (60,60).
  const p = (t: number) => {
    const x = (1 - t) ** 2 * 10 + 2 * (1 - t) * t * 60 + t ** 2 * 290
    const y = (1 - t) ** 2 * 290 + 2 * (1 - t) * t * 60 + t ** 2 * 30
    const dx = 2 * (1 - t) * (60 - 10) + 2 * t * (290 - 60)
    const dy = 2 * (1 - t) * (60 - 290) + 2 * t * (30 - 60)
    return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI }
  }
  const leaflets = Array.from({ length: 16 }, (_, i) => {
    const t = 0.12 + i * 0.053
    const { x, y, angle } = p(t)
    const len = 70 - i * 3.2
    return [-1, 1].map((side) => (
      <ellipse key={`${i}-${side}`} cx={x} cy={y} rx={len / 2} ry={5.5} transform={`rotate(${angle + side * 52} ${x} ${y}) translate(${len / 2} 0)`} />
    ))
  })
  return (
    <svg viewBox="0 0 300 300" aria-hidden className={cn("pointer-events-none select-none", flip && "-scale-x-100", className)}>
      <g className="fill-current">
        <path d="M10 290 Q60 60 290 30" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        {leaflets}
      </g>
    </svg>
  )
}

/** A broad tropical leaf with a midrib and veins. */
export function BroadLeaf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 260" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <path className="fill-current" d="M100 255 C30 200 5 130 30 60 C45 20 80 5 100 2 C120 5 155 20 170 60 C195 130 170 200 100 255Z" />
      <g stroke="white" strokeOpacity="0.45" strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M100 250 L100 15" />
        {[50, 85, 120, 155, 190].map((y, i) => (
          <g key={y}>
            <path d={`M100 ${y + 20} Q${70 - i * 2} ${y + 5} ${45 + i * 3} ${y - 15}`} />
            <path d={`M100 ${y + 20} Q${130 + i * 2} ${y + 5} ${155 - i * 3} ${y - 15}`} />
          </g>
        ))}
      </g>
    </svg>
  )
}

/** Soft mint waves behind a section. */
export function SoftWaves({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden className={cn("pointer-events-none [mask-image:linear-gradient(to_bottom,black_55%,transparent)]", className)}>
      <path fill="#dcefe3" fillOpacity="0.7" d="M0 160 C240 80 480 240 720 170 C960 100 1200 220 1440 150 L1440 320 L0 320Z" />
      <path fill="#cfe8d9" fillOpacity="0.55" d="M0 220 C300 150 520 290 820 220 C1080 160 1260 260 1440 210 L1440 320 L0 320Z" />
    </svg>
  )
}

/** Torn-paper bottom edge (sits at the bottom of a photo banner). */
export function TornEdge({ className }: { className?: string }) {
  const pts = Array.from({ length: 49 }, (_, i) => `${i * 30},${18 + ((i * 37) % 11) - ((i * 13) % 7)}`).join(" ")
  return (
    <svg viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden className={cn("pointer-events-none", className)}>
      <polygon className="fill-current" points={`0,40 ${pts} 1440,40`} />
    </svg>
  )
}
