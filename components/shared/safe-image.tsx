"use client"

import NextImage, { type ImageProps } from "next/image"
import { useCallback, useState, type ImgHTMLAttributes, type Ref, type SyntheticEvent } from "react"
import { cn } from "@/lib/utils"

/** Shown when an image can't be loaded at all (#417) */
export const IMAGE_FALLBACK = "/images/image-unavailable.svg"

type Stage = "optimized" | "direct" | "fallback"

/**
 * next/image with what every uploaded photo needs (#417):
 * - a soft placeholder while the image is on its way,
 * - one more try straight from storage when the image service fails (a slow or timed-out upload),
 * - then the "Image unavailable" picture instead of a broken image or its file name.
 * Same props as next/image, so it replaces it anywhere.
 */
export default function SafeImage({ src, className, onLoad, onError, unoptimized, placeholder, ref, ...props }: ImageProps & { ref?: Ref<HTMLImageElement> }) {
  const key = typeof src === "string" ? src : "default" in src ? src.default.src : src.src
  const [state, setState] = useState<{ key: string; stage: Stage; loaded: boolean }>({ key, stage: "optimized", loaded: false })
  // A new picture starts over
  const current = state.key === key ? state : { key, stage: "optimized" as Stage, loaded: false }
  const missing = !src || (typeof src === "string" && !src.trim())
  const stage: Stage = missing ? "fallback" : current.stage

  function handleError(e: SyntheticEvent<HTMLImageElement, Event>) {
    onError?.(e)
    // An image already served as-is (data:, blob:, SVG or unoptimized) has nothing else to try
    const direct = unoptimized || (typeof src === "string" && /^(data:|blob:)|\.svg($|\?)/i.test(src))
    setState({ key, stage: stage === "optimized" && !direct ? "direct" : "fallback", loaded: false })
  }

  // An image that finished before the page came alive (cached, or failed) sends no event: look at it once
  const settled = useSettled(key,
    () => setState((s) => (s.key === key && !s.loaded ? { ...s, loaded: true } : s)),
    () => setState((s) => (s.key === key && s.stage !== "fallback" ? { key, stage: s.stage === "optimized" && !unoptimized ? "direct" : "fallback", loaded: false } : s)),
  )

  return (
    <NextImage
      {...props}
      ref={(el) => { settled(el); if (typeof ref === "function") ref(el); else if (ref) ref.current = el }}
      src={stage === "fallback" ? IMAGE_FALLBACK : src}
      unoptimized={stage !== "optimized" || unoptimized}
      placeholder={stage === "fallback" ? "empty" : placeholder}
      data-image-state={stage === "fallback" ? "fallback" : current.loaded ? "loaded" : "loading"}
      className={cn(className, !current.loaded && stage !== "fallback" && "animate-pulse bg-stone-200")}
      onLoad={(e) => { onLoad?.(e); if (!current.loaded) setState({ ...current, stage, loaded: true }) }}
      onError={stage === "fallback" ? undefined : handleError}
    />
  )
}

/** A plain <img> (local previews of a chosen file, QR prints) with the same placeholder and fallback (#417) */
export function SafeImg({ src, className, onLoad, onError, alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const key = typeof src === "string" ? src : ""
  const [state, setState] = useState({ key, failed: false, loaded: false })
  const current = state.key === key ? state : { key, failed: false, loaded: false }
  const failed = current.failed || !key
  const settled = useSettled(key,
    () => setState((s) => (s.key === key && !s.loaded ? { ...s, loaded: true } : s)),
    () => setState((s) => (s.key === key && !s.failed ? { key, failed: true, loaded: false } : s)),
  )
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      ref={settled}
      alt={alt}
      src={failed ? IMAGE_FALLBACK : key}
      data-image-state={failed ? "fallback" : current.loaded ? "loaded" : "loading"}
      className={cn(className, !current.loaded && !failed && "animate-pulse bg-stone-200")}
      onLoad={(e) => { onLoad?.(e); if (!current.loaded) setState({ ...current, loaded: true }) }}
      onError={(e) => { onError?.(e); if (!failed) setState({ key, failed: true, loaded: false }) }}
    />
  )
}

/** Calls loaded / failed for an image that was already done when it got onto the page */
function useSettled(key: string, loaded: () => void, failed: () => void) {
  return useCallback((el: HTMLImageElement | null) => {
    if (!el || !el.complete || !el.getAttribute("src")) return
    if (el.naturalWidth > 0) loaded()
    else failed()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the callbacks only depend on key
  }, [key])
}
