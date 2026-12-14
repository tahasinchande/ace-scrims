"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  ChevronRight,
  Users,
  Zap,
  Trophy,
  Layers,
  Boxes,
} from "lucide-react"
import { useLanguage } from "@/lib/language"
import { useViewMode } from "@/lib/view-mode"
import { BRAND } from "@/lib/brand"
import type { LiveShowcaseSummary } from "@/lib/queries/showcase"

const HERO_TYPEWRITER_PHRASES = [
  "COMPETITIVE SCRIMS",
  "LIVE CASH LOBBIES",
  "INSTANT ROOM IDS",
] as const

function useHeroTypewriter(phrases: readonly string[]) {
  const [text, setText] = useState<string>(phrases[0] ?? "")

  useEffect(() => {
    if (typeof window === "undefined" || phrases.length <= 1) return
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) return

    let phraseIdx = 0
    let charIdx = phrases[0].length
    let isDeleting = true
    let timerId: ReturnType<typeof setTimeout> | null = null
    let cancelled = false

    const scheduleNext = (delay: number) => {
      timerId = setTimeout(tick, delay)
    }

    const tick = () => {
      if (cancelled) return
      const currentPhrase = phrases[phraseIdx]

      if (isDeleting) {
        if (charIdx > 0) {
          charIdx -= 1
          setText(currentPhrase.slice(0, charIdx))
          scheduleNext(35)
        } else {
          isDeleting = false
          phraseIdx = (phraseIdx + 1) % phrases.length
          scheduleNext(260)
        }
      } else {
        const target = phrases[phraseIdx]
        if (charIdx < target.length) {
          charIdx += 1
          setText(target.slice(0, charIdx))
          scheduleNext(60)
        } else {
          isDeleting = true
          scheduleNext(3000)
        }
      }
    }

    // Let the entrance finish, then show the DeepCharts-style type-out swap soon after load
    scheduleNext(2200)

    return () => {
      cancelled = true
      if (timerId) clearTimeout(timerId)
    }
  }, [phrases])

  return text
}

export function Hero({
  stats,
  showcase,
}: {
  stats: { scrimsTonight: number; totalTeams: number; totalPrize: number }
  showcase?: LiveShowcaseSummary
}) {
  const { t } = useLanguage()
  const { mode, setMode } = useViewMode()
  const typedHighlight = useHeroTypewriter(HERO_TYPEWRITER_PHRASES)

  const activeScrims = stats.scrimsTonight ?? 0
  const totalSlots = stats.totalTeams ?? 0
  const formatLine = showcase?.timeWindow || t("matches_per_scrim", "Live Daily Format")

  return (
    <section className="relative min-h-[88svh] w-full max-w-full overflow-x-clip overflow-hidden bg-transparent">
      {/* 3D Mode atmospheric framing (zero filter:blur over live WebGL canvas for 60fps smoothness) */}
      {mode === "3d" && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden w-full max-w-full">
          <div className="absolute inset-0 bg-gradient-to-r from-[#040814]/56 via-transparent to-transparent z-[1]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040814]/54 via-transparent to-transparent z-[1]" />
          <div
            className="absolute top-0 left-0 right-0 h-px z-[2]"
            style={{
              background:
                "linear-gradient(to right, transparent, rgba(var(--rushx-accent-rgb), 0.5), transparent)",
            }}
          />
          <div
            className="absolute inset-0 z-[1]"
            style={{
              background:
                "radial-gradient(48% 42% at 8% 36%, rgba(var(--rushx-primary-rgb), 0.16) 0%, transparent 72%)",
            }}
          />
        </div>
      )}

      {/* 2D Ambient Mode — open transparent framing so full-viewport dynamic color shifting shines cleanly */}
      {mode === "2d" && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-black/8 via-transparent to-transparent z-[1]" />
      )}

      <div className="relative z-10 mx-auto flex min-h-[86svh] max-w-6xl items-center px-4 py-16 md:px-6 w-full overflow-hidden">
        <div className="w-full max-w-full">
          <div className="flex max-w-4xl flex-col justify-center w-full">
            {/* Top Status Eyebrow (0ms) & 2D / 3D Selection Toggle */}
            <div
              className="rushx-hero-fade flex flex-wrap items-center gap-x-5 gap-y-3 mb-6"
              style={{ animationDelay: "150ms" }}
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] font-medium text-slate-200/90 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <span
                    className="rushx-status-pulse size-1.5 rounded-full bg-emerald-400"
                    style={{ ["--rushx-pulse-rgb" as string]: "52, 211, 153" }}
                    aria-hidden="true"
                  />
                  {activeScrims > 0
                    ? `${activeScrims} ${t("scrims_tonight", "Active Lobbies Today")}`
                    : t("scrims_tonight", "Competitive Free Fire Scrims")}
                </span>
                {showcase?.timeWindow && (
                  <>
                    <span className="text-accent/60" aria-hidden="true">·</span>
                    <span className="text-slate-200">{showcase.timeWindow}</span>
                  </>
                )}
                <span className="text-accent/60" aria-hidden="true">·</span>
                <span className="text-accent">Mobile-Only Fair Play</span>
              </div>

              {/* 2D / 3D Mode Selector Switch */}
              <div
                className="inline-flex items-center rounded-xl border border-[rgba(var(--rushx-soft-rgb),0.22)] bg-[#060c1e]/75 p-0.5 backdrop-blur-md shadow-lg"
                role="group"
                aria-label="View Mode Selector"
              >
                <button
                  type="button"
                  onClick={() => setMode("2d")}
                  className={`rushx-btn-splash inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-[180ms] ease-out active:scale-[0.98] cursor-pointer ${
                    mode === "2d"
                      ? "rushx-primary-btn text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                  title="Switch to 2D Ambient Mode"
                >
                  <Layers className="size-3.5" />
                  2D Ambient
                </button>
                <button
                  type="button"
                  onClick={() => setMode("3d")}
                  className={`rushx-btn-splash inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-[180ms] ease-out active:scale-[0.98] cursor-pointer ${
                    mode === "3d"
                      ? "rushx-primary-btn text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                  title="Switch to 3D Cyber Mode"
                >
                  <Boxes className="size-3.5" />
                  3D Cyber
                </button>
              </div>
            </div>

            {/* Primary H1 (80ms) — Oversized RushX ORGANIZATION brand centerpiece */}
            <h1
              className="rushx-hero-fade font-display font-black leading-none tracking-tight"
              style={{ animationDelay: "720ms" }}
            >
              <span className="sr-only">{t("hero_title", BRAND.name)}</span>
              <span className="relative block w-full max-w-[440px] sm:max-w-[680px] md:max-w-[820px] lg:max-w-[880px] -ml-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BRAND.assets.fullWordmark}
                  alt={BRAND.name}
                  className="rushx-hero-img block w-full h-auto max-h-[98px] sm:max-h-[144px] md:max-h-[172px] object-contain object-left drop-shadow-[0_10px_34px_rgba(var(--rushx-primary-rgb),0.36)] select-none transition-transform duration-500 ease-out hover:scale-[1.01]"
                />
              </span>
            </h1>

            {/* Dynamic Typewriter Subheadline H2 (160ms) */}
            <h2
              className="rushx-hero-fade mt-3 font-display text-lg font-bold uppercase tracking-[0.06em] text-slate-100/95 sm:text-2xl md:text-[28px] lg:text-[32px] min-h-[1.35em]"
              style={{ animationDelay: "430ms" }}
            >
              <span className="text-slate-100/95">DOMINATE </span>
              <span className="text-accent" aria-live="polite">
                {typedHighlight}
              </span>
              <span className="rushx-typewriter-cursor" aria-hidden="true" />
            </h2>

            {/* Subtitle Body Copy (220ms) */}
            <p
              className="rushx-hero-fade mt-4 max-w-2xl text-base leading-relaxed text-slate-200/85 text-pretty md:text-lg"
              style={{ animationDelay: "580ms" }}
            >
              {t(
                "hero_subtitle",
                "Bangladesh's most competitive Free Fire scrims. Daily competitive lobbies, instant booking, automated gateway payments, and cash prize pools. Your squad vs the best."
              )}
            </p>

            {/* Action Buttons (280ms) */}
            <div
              className="rushx-hero-fade mt-8 flex flex-wrap items-center gap-4"
              style={{ animationDelay: "720ms" }}
            >
              <Button
                asChild
                size="lg"
                className="group h-12 px-8 font-display text-sm font-bold tracking-wide transition-all duration-[180ms] ease-out hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <Link
                  href="#schedule"
                  onClick={(e) => {
                    const el = document.getElementById("schedule")
                    if (el) {
                      e.preventDefault()
                      el.scrollIntoView({ behavior: "smooth" })
                    }
                  }}
                >
                  {t("browse_scrims", "Browse Scrims")}
                  <ChevronRight className="size-4 ml-1 transition-transform duration-[180ms] ease-out group-hover:translate-x-0.5" />
                </Link>
              </Button>

              <Button
                asChild
                size="lg"
                variant="outline"
                className="glass h-12 px-8 font-semibold text-foreground transition-all duration-[180ms] ease-out hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <Link href="/results">{t("view_results", "View Results")}</Link>
              </Button>

              <span className="text-xs text-slate-300/80 hidden sm:inline-flex items-center gap-1.5 pl-1">
                Mode:{" "}
                <strong className="font-semibold text-white">
                  {mode === "2d" ? "2D Ambient" : "3D Cyber Experience"}
                </strong>
              </span>
            </div>

            {/* Cyber Stats Strip — 100ms staggered entrance */}
            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
              <div
                className="rushx-hero-fade dc-surface dc-card-hover rushx-box-splash rounded-xl p-3.5 sm:p-4"
                style={{ animationDelay: "860ms" }}
              >
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Zap className="size-3.5 text-accent" aria-hidden />
                  {t("scrims_tonight", "Active Lobbies")}
                </dt>
                <dd className="mt-1 font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                  {activeScrims > 0 ? activeScrims : "Live"}
                </dd>
              </div>

              <div
                className="rushx-hero-fade dc-surface dc-card-hover rushx-box-splash rounded-xl p-3.5 sm:p-4"
                style={{ animationDelay: "980ms" }}
              >
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Users className="size-3.5 text-accent" aria-hidden />
                  {t("team_slots", "Team Slots")}
                </dt>
                <dd className="mt-1 font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                  {totalSlots > 0 ? totalSlots : "Open"}
                </dd>
              </div>

              <div
                className="rushx-hero-fade dc-surface dc-card-hover rushx-box-splash rounded-xl p-3.5 sm:p-4"
                style={{ animationDelay: "1100ms" }}
              >
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Trophy className="size-3.5 text-accent" aria-hidden />
                  {showcase?.timeWindow ? "Schedule" : t("scrim_format", "Format")}
                </dt>
                <dd className="mt-1 font-display text-sm sm:text-base font-bold text-accent leading-tight">
                  {formatLine}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}

