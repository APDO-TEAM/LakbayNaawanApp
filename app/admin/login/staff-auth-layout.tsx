import Image from "@/components/shared/safe-image"

// The staff sign-in pages' backdrop (#174, #191): the blurred Naawan sunset, the "Naawan Is Home"
// branding on the left, a thin divider, and the glass panel on the right. Stacks on mobile.
export function StaffAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10 sm:py-16">
      {/* The sunset without the branding baked in, blurred; scaled up so the blur has no pale edges */}
      <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" className="scale-105 object-cover blur-[6px]" />
      <div className="absolute inset-0 bg-black/10" />
      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.15fr_auto_1fr] lg:gap-12">
        <div className="flex justify-center lg:justify-end">
          <Image src="/naawan-is-home.png" alt="Naawan is Home" width={1000} height={377} priority
            className="h-auto w-full max-w-[19rem] sm:max-w-md lg:max-w-[36rem] drop-shadow-[0_6px_18px_rgba(0,0,0,.35)]" />
        </div>
        <div aria-hidden className="hidden h-72 w-px bg-white/55 lg:block" />
        {children}
      </div>
    </div>
  )
}

/** The glass panel of the reference design (#191): readable dark-green text on a frosted card. */
export function GlassPanel({ label, children, footer }: { label: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[36rem]">
      <section aria-label={label}
        className="rounded-[2rem] border border-white/70 bg-white/30 p-6 shadow-[0_20px_60px_rgba(0,0,0,.25)] backdrop-blur-xl sm:p-10">
        {children}
      </section>
      {footer}
    </div>
  )
}
