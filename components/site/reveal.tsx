"use client"

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { DEEPCHARTS_EASE } from "@/lib/intro-motion"
import { cn } from "@/lib/utils"

export { DEEPCHARTS_EASE }

/**
 * Progressive, SSR-safe Fade-In reveal hook:
 * - SSR & first paint are ALWAYS visible (opacity: 1) — elements can NEVER stay blank/hidden.
 * - On client mount:
 *   • Elements strictly BELOW the initial fold are primed with `data-reveal="hidden"` and
 *     smoothly transition to `data-reveal="visible"` once as the user scrolls down.
 *   • Elements ALREADY inside or above the viewport stay visible immediately (or run a
 *     pure CSS fade-in keyframe if `immediate` is set) and are NEVER hidden.
 * - Uses IntersectionObserver (threshold: 0, generous bottom rootMargin) + capturing document
 *   scroll listener (works inside iframes and nested scrollers) + layout-settle checks.
 * - Runs once per mount with zero React state flips and zero Motion variant lockups.
 */
function useProgressiveReveal(
  ref: React.RefObject<HTMLDivElement | null>,
  options: { immediate?: boolean } = {}
) {
  const { immediate = false } = options
  const latchedRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === "undefined") return

    let doneTimer: number | null = null
    const clearDone = () => {
      if (doneTimer !== null) {
        window.clearTimeout(doneTimer)
        doneTimer = null
      }
    }

    // After the entrance finishes, drop every filter/transform so no stacking context or
    // GPU layer is left behind on the element.
    const scheduleDone = (from: "visible" | "intro") => {
      clearDone()
      const dur = parseFloat(el.style.getPropertyValue("--reveal-dur")) || 900
      const delay = parseFloat(el.style.getPropertyValue("--reveal-delay")) || 0
      const wordCount = el.querySelectorAll(".rx-word").length
      doneTimer = window.setTimeout(() => {
        if (el.dataset.reveal === from) el.dataset.reveal = "done"
      }, dur + delay + wordCount * 70 + 250)
    }

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (prefersReduced) {
      latchedRef.current = true
      el.dataset.reveal = "done"
      return
    }

    // Effect re-run (e.g. React StrictMode in dev): keep whatever state was reached
    if (latchedRef.current) {
      const state = el.dataset.reveal
      if (state === "visible" || state === "intro") scheduleDone(state)
      else if (!state) el.dataset.reveal = "done"
      return clearDone
    }

    const revealNow = () => {
      if (latchedRef.current) return
      latchedRef.current = true
      el.dataset.reveal = "visible"
      scheduleDone("visible")
    }

    const vh = window.innerHeight || document.documentElement.clientHeight || 800
    const initialRect = el.getBoundingClientRect()

    // Immediate hero elements animate through their own CSS class and are never hidden
    if (immediate) {
      latchedRef.current = true
      el.dataset.reveal = "done"
      return
    }

    // Unmeasured or already scrolled past: never hide
    if (vh < 200 || initialRect.height === 0 || initialRect.bottom <= 0) {
      latchedRef.current = true
      el.dataset.reveal = "done"
      return
    }

    // Already inside the first screen: it has been playing its CSS entrance since the first
    // server-rendered paint (data-rx), so let that finish instead of cutting it short.
    if (initialRect.top < vh * 0.96) {
      latchedRef.current = true
      el.dataset.reveal = "intro"
      scheduleDone("intro")
      return clearDone
    }

    // Strictly below the fold: prime hidden state & observe smoothly
    el.dataset.reveal = "hidden"

    const checkRect = () => {
      if (latchedRef.current) return
      const rect = el.getBoundingClientRect()
      const currentVh = window.innerHeight || document.documentElement.clientHeight || 800
      if (rect.top <= currentVh + 80 || rect.bottom <= 0) {
        revealNow()
        cleanup()
      }
    }

    let io: IntersectionObserver | null = null
    const cleanup = () => {
      io?.disconnect()
      io = null
      document.removeEventListener("scroll", checkRect, true)
      window.removeEventListener("scroll", checkRect)
      window.removeEventListener("resize", checkRect)
    }

    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top <= (window.innerHeight || 800) + 80
            ) {
              revealNow()
              cleanup()
              break
            }
          }
        },
        {
          threshold: 0,
          rootMargin: "0px 0px 80px 0px",
        }
      )
      io.observe(el)
    } else {
      revealNow()
      return clearDone
    }

    document.addEventListener("scroll", checkRect, { passive: true, capture: true })
    window.addEventListener("scroll", checkRect, { passive: true })
    window.addEventListener("resize", checkRect, { passive: true })

    // Catch anchor jumps (#schedule, #contact) or late layout shifts
    const settle1 = window.setTimeout(checkRect, 180)
    const settle2 = window.setTimeout(checkRect, 600)
    // Absolute safety net: nothing may ever stay hidden
    const safety = window.setTimeout(() => {
      if (el.dataset.reveal === "hidden") checkRect()
    }, 2500)

    return () => {
      window.clearTimeout(settle1)
      window.clearTimeout(settle2)
      window.clearTimeout(safety)
      clearDone()
      cleanup()
    }
  }, [immediate, ref])
}

/**
 * Legacy export kept for compatibility with any callers.
 */
export function useReliableOnceReveal(
  ref: React.RefObject<HTMLDivElement | null>,
  _reduced: boolean | null,
  immediate = false
) {
  useProgressiveReveal(ref, { immediate })
  return true
}

/** Marks a wrapper so its first-screen entrance runs from the very first server-rendered paint. */
function rxAttr(immediate: boolean): { "data-rx"?: "" } {
  return immediate ? {} : { "data-rx": "" }
}

function buildRevealStyle(
  y: number,
  duration: number,
  delay: number,
  scale = 0.99,
  blur = 8
): CSSProperties {
  // DeepCharts-style amplification: every call site keeps its own timing "shape",
  // but the entrance is bolder (longer, deeper blur, bigger rise and settle).
  const boostedY = Math.min(Math.round(Math.max(y, 14) * 1.7), 44)
  const boostedDur = Math.max(duration * 1.5, 0.9)
  const boostedBlur = Math.round(Math.max(blur, 8) * 1.5)
  const boostedScale = Math.max(1 - (1 - scale) * 2.2, 0.94)
  const boostedDelay = delay * 1.2
  return {
    ["--reveal-y" as string]: `${boostedY}px`,
    ["--reveal-dur" as string]: `${Math.round(boostedDur * 1000)}ms`,
    ["--reveal-delay" as string]: `${Math.round(boostedDelay * 1000)}ms`,
    ["--reveal-scale" as string]: String(boostedScale),
    ["--reveal-blur" as string]: `${boostedBlur}px`,
  }
}

/**
 * Heading reveal (SSR-safe, smooth GPU blur-fade + slide on initial load or scroll).
 */
export function BlurTextReveal({
  text,
  as = "h2",
  id,
  className,
  delay = 0,
  duration = 0.6,
  blur = 8,
  immediate = false,
}: {
  text: string
  as?: "h1" | "h2" | "h3" | "p" | "span"
  id?: string
  className?: string
  delay?: number
  wordStagger?: number
  duration?: number
  blur?: number
  immediate?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useProgressiveReveal(ref, { immediate })
  const Tag = as
  const words = text.split(/\s+/).filter(Boolean)

  return (
    <div
      ref={ref}
      {...rxAttr(immediate)}
      data-reveal-words={immediate ? undefined : ""}
      className={immediate ? "rushx-hero-fade" : undefined}
      style={
        immediate
          ? { animationDelay: `${Math.round(delay * 1000)}ms` }
          : buildRevealStyle(16, duration, delay, 0.995, blur)
      }
    >
      <Tag id={id} className={className}>
        {immediate
          ? text
          : words.map((word, i) => (
              <span key={`${word}-${i}`}>
                <span className="rx-word" style={{ ["--i" as string]: i }}>
                  {word}
                </span>
                {i < words.length - 1 ? " " : null}
              </span>
            ))}
      </Tag>
    </div>
  )
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = 16,
  duration = 0.6,
  blur = 8,
  immediate = false,
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
  duration?: number
  blur?: number
  immediate?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useProgressiveReveal(ref, { immediate })

  return (
    <div
      ref={ref}
      {...rxAttr(immediate)}
      style={
        immediate
          ? { animationDelay: `${Math.round(delay * 1000)}ms` }
          : buildRevealStyle(y, duration, delay, 0.99, blur)
      }
      className={cn(immediate && "rushx-hero-fade", className)}
    >
      {children}
    </div>
  )
}

/**
 * Masked typography slide-up reveal (SSR-safe, guaranteed visible).
 */
export function MaskedLineReveal({
  children,
  className,
  innerClassName,
  delay = 0,
  duration = 0.6,
  immediate = false,
}: {
  children: ReactNode
  className?: string
  innerClassName?: string
  delay?: number
  duration?: number
  immediate?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useProgressiveReveal(ref, { immediate })

  return (
    <div
      ref={ref}
      {...rxAttr(immediate)}
      style={
        immediate
          ? { animationDelay: `${Math.round(delay * 1000)}ms` }
          : buildRevealStyle(18, duration, delay, 1)
      }
      className={cn("py-0.5", immediate && "rushx-hero-fade", className)}
    >
      <div className={innerClassName}>{children}</div>
    </div>
  )
}

/**
 * Editorial visual/media reveal for showcase photography and victory banners.
 */
export function VisualReveal({
  children,
  className,
  delay = 0,
  duration = 0.64,
  y = 20,
  initialScale = 0.985,
  immediate = false,
}: {
  children: ReactNode
  className?: string
  delay?: number
  duration?: number
  y?: number
  initialScale?: number
  immediate?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useProgressiveReveal(ref, { immediate })

  return (
    <div
      ref={ref}
      {...rxAttr(immediate)}
      style={
        immediate
          ? { animationDelay: `${Math.round(delay * 1000)}ms` }
          : buildRevealStyle(y, duration, delay, initialScale)
      }
      className={cn(immediate && "rushx-hero-fade", className)}
    >
      {children}
    </div>
  )
}

export function RevealStagger({
  children,
  className,
  delay = 0,
  immediate = false,
}: {
  children: ReactNode
  className?: string
  stagger?: number
  delay?: number
  immediate?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useProgressiveReveal(ref, { immediate })

  return (
    <div
      ref={ref}
      {...rxAttr(immediate)}
      style={
        immediate
          ? { animationDelay: `${Math.round(delay * 1000)}ms` }
          : buildRevealStyle(16, 0.56, delay, 0.995)
      }
      className={cn(immediate && "rushx-hero-fade", className)}
    >
      {children}
    </div>
  )
}

export function RevealItem({
  children,
  className,
}: {
  children: ReactNode
  className?: string
  y?: number
  duration?: number
}) {
  return <div className={cn(className)}>{children}</div>
}

/**
 * Lightweight non-blocking route transition wrapper (SSR-safe, always visible).
 */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const pathname = usePathname()

  return (
    <div key={pathname} className={cn("rushx-page-fade", className)}>
      {children}
    </div>
  )
}

/**
 * Fast, snappy operational transition for Admin Panel route & tab switches (180ms opacity + translateY(6px)).
 */
export function AdminViewTransition({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") || ""
  const routeKey = `${pathname}?${tab}`

  return (
    <div key={routeKey} className={cn("rushx-admin-view-enter", className)}>
      {children}
    </div>
  )
}
