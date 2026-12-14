"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  CreditCard,
  KeyRound,
  Trophy,
  ShieldCheck,
  Bell,
  Wallet,
  CalendarClock,
  Swords,
  ChevronRight,
  Users,
  Lock,
  Radio,
} from "lucide-react"
import { WhatsAppIcon } from "@/components/site/brand-icons"
import { useLanguage } from "@/lib/language"
import { LiveSupportButton } from "@/components/site/live-support-button"
import { BlurTextReveal, Reveal, VisualReveal } from "@/components/site/reveal"
import type { LiveShowcaseSummary } from "@/lib/queries/showcase"

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string
  title: string
  subtitle?: string
}) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center relative">
      <Reveal y={16} duration={0.6} delay={0} blur={8}>
        <div className="inline-flex items-center gap-2.5 mb-3">
          <span
            className="h-px w-6"
            style={{
              background: "linear-gradient(to right, transparent, rgba(var(--rushx-soft-rgb), 0.85))",
            }}
          />
          <p className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            {eyebrow}
          </p>
          <span
            className="h-px w-6"
            style={{
              background: "linear-gradient(to left, transparent, rgba(var(--rushx-accent-rgb), 0.85))",
            }}
          />
        </div>
      </Reveal>

      <BlurTextReveal
        as="h2"
        text={title}
        delay={0.08}
        duration={0.6}
        blur={8}
        className="font-display text-3xl font-bold tracking-tight text-balance md:text-4xl text-foreground"
      />

      {subtitle && (
        <Reveal y={16} duration={0.6} delay={0.16} blur={8}>
          <p className="mt-3.5 text-sm sm:text-base text-muted-foreground leading-relaxed text-pretty">
            {subtitle}
          </p>
        </Reveal>
      )}
    </div>
  )
}

function SpotlightCard({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  const cardRef = useRef<HTMLDivElement>(null)

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty("--spot-x", `${Math.round(e.clientX - rect.left)}px`)
    el.style.setProperty("--spot-y", `${Math.round(e.clientY - rect.top)}px`)
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      className={`dc-surface dc-card-hover rushx-box-splash group relative rounded-2xl p-6 overflow-hidden ${className}`}
    >
      {/* Radial cursor spotlight glow on hover */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(240px circle at var(--spot-x, 50%) var(--spot-y, 20%), rgba(var(--rushx-primary-rgb), 0.16), rgba(var(--rushx-accent-rgb), 0.06) 45%, transparent 72%)",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-50 group-hover:opacity-100 transition-opacity duration-200"
        style={{
          background:
            "linear-gradient(to right, transparent, rgba(var(--rushx-soft-rgb), 0.65), transparent)",
        }}
      />
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  )
}

export function Features({ showcase }: { showcase?: LiveShowcaseSummary }) {
  const { lang, t } = useLanguage()

  const prizeBody =
    showcase?.maxPrizePoolBdt
      ? lang === "bn"
        ? `প্রতিটি লবিতে নিশ্চিত প্রাইজ পুল (সর্বোচ্চ ৳${showcase.maxPrizePoolBdt.toLocaleString()} পর্যন্ত)। বিজয়ীদের তালিকা ও স্ক্রিনশট প্রুফসহ দ্রুত পুরষ্কার পাঠানো হয়।`
        : `Guaranteed cash prize pools (up to ৳${showcase.maxPrizePoolBdt.toLocaleString()}) paid directly to top squads with verified result proof.`
      : t("feat3_body", "Every lobby has a guaranteed cash prize pool. Winners are published with proof and prizes are paid out fast.")

  const payoutBody =
    showcase?.payoutSla && lang === "en"
      ? `${showcase.payoutSla} — verified payouts sent directly to the team leader's payout wallet after result publication.`
      : t("facility_5_body", "Prizes are paid directly to the winner's payout wallet after match result verification.")

  const features = [
    {
      icon: CreditCard,
      title: t("feat1_title", "Instant Auto Payment"),
      body: t("feat1_body", "Pay through secure automated gateway or account balance. Your slot is confirmed the second your payment clears."),
      color: "text-accent",
    },
    {
      icon: KeyRound,
      title: t("feat2_title", "Room ID On Time"),
      body: t("feat2_body", "Room ID and password are published to paid teams right in your dashboard before match start."),
      color: "text-accent",
    },
    {
      icon: Trophy,
      title: t("facility_1", "Top 3 Prize Pool"),
      body: prizeBody,
      color: "text-accent",
    },
    {
      icon: ShieldCheck,
      title: t("facility_2", "Top 3 & MVP Face Banners"),
      body: t("facility_2_body", "Exclusive Top 3 Face Banners, MVP Face Banner & Overall Standing Banners published on results."),
      color: "text-emerald-400",
    },
    {
      icon: Bell,
      title: t("facility_5", "Fast Verified Payouts"),
      body: payoutBody,
      color: "text-accent",
    },
    {
      icon: Wallet,
      title: t("feat6_title", "Transparent History"),
      body: t("feat6_body", "Every booking, payment and result is tracked in your dashboard. Full transaction history, always."),
      color: "text-accent",
    },
  ]

  return (
    <section className="relative mx-auto max-w-6xl px-4 py-20 md:px-6 overflow-hidden" aria-labelledby="features-heading">
      <div
        className="pointer-events-none absolute -left-40 top-1/2 -translate-y-1/2 w-[28rem] h-[28rem] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(var(--rushx-primary-rgb), 0.14) 0%, rgba(var(--rushx-primary-rgb), 0) 68%)",
        }}
        aria-hidden
      />

      <SectionHeading
        eyebrow={t("features_eyebrow", "Why RushX Organization")}
        title={t("features_title", "Built for serious squads")}
        subtitle={t("features_subtitle", "Everything a competitive Free Fire team needs — automated, transparent and fast.")}
      />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 relative z-10">
        {features.map((f, i) => (
          <Reveal
            key={f.title}
            delay={(i % 3) * 0.1}
            y={20}
            duration={0.55}
            blur={8}
            className="h-full"
          >
            <SpotlightCard className="h-full">
              <div>
                <f.icon className={`mb-4 size-5 ${f.color} transition-transform duration-200 ease-out group-hover:scale-110`} aria-hidden />
                <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/**
 * Sequential Process / Match Flow Diagram (1.6s choreographed pipeline)
 * Node 1 (0.3s) -> SVG Connector 1 (0.45s) -> Node 2 (0.35s) -> SVG Connector 2 (0.45s) -> Node 3 (0.4s)
 * SSR-safe: defaults to "visible", primes only if strictly below the initial fold, then plays once on scroll.
 */
function MatchFlowDiagram() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<"visible" | "primed" | "playing">("visible")

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof window === "undefined") return

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) return

    const vh = window.innerHeight || document.documentElement.clientHeight || 800
    const initialRect = el.getBoundingClientRect()
    if (initialRect.top < vh * 0.94 || initialRect.height === 0) {
      return
    }

    setPhase("primed")

    let done = false
    const triggerPlay = () => {
      if (done) return
      done = true
      setPhase("playing")
      cleanup()
    }

    let io: IntersectionObserver | null = null
    const onScroll = () => {
      const rect = el.getBoundingClientRect()
      const currentVh = window.innerHeight || document.documentElement.clientHeight || 800
      if (rect.top <= currentVh * 0.88) {
        triggerPlay()
      }
    }

    const cleanup = () => {
      io?.disconnect()
      io = null
      window.removeEventListener("scroll", onScroll)
      document.removeEventListener("scroll", onScroll, true)
    }

    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              triggerPlay()
              break
            }
          }
        },
        { threshold: 0.15 }
      )
      io.observe(el)
    } else {
      triggerPlay()
      return
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    document.addEventListener("scroll", onScroll, { passive: true, capture: true })

    return cleanup
  }, [])

  const isHidden = phase === "primed"
  const isAnimated = phase === "playing"

  const nodeStyle = (delayMs: number, durationMs: number): React.CSSProperties => ({
    opacity: isHidden ? 0 : 1,
    filter: isHidden ? "blur(6px)" : "blur(0px)",
    transform: isHidden ? "translate3d(0, 14px, 0) scale(0.97)" : "translate3d(0, 0, 0) scale(1)",
    transition: isAnimated
      ? `opacity ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, filter ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`
      : "none",
  })

  const lineStyle = (delayMs: number, durationMs: number): React.CSSProperties => ({
    strokeDasharray: 140,
    strokeDashoffset: isHidden ? 140 : 0,
    transition: isAnimated
      ? `stroke-dashoffset ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`
      : "none",
  })

  return (
    <div
      ref={containerRef}
      aria-label="Automated match booking flow"
      className="mb-10 dc-surface rounded-2xl p-5 sm:p-6 border border-white/[0.08]"
    >
      <div className="mb-4 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
        <span className="inline-flex items-center gap-2 text-accent">
          <span
            className="rushx-status-pulse size-1.5 rounded-full bg-emerald-400"
            style={{ ["--rushx-pulse-rgb" as string]: "52, 211, 153" }}
            aria-hidden="true"
          />
          Automated Match Pipeline
        </span>
        <span className="font-mono text-[10px] text-slate-400">Zero Manual Delay</span>
      </div>

      <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {/* Node 1: Team Registration (0ms -> 300ms) */}
        <div
          style={nodeStyle(0, 300)}
          className="rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-3.5 flex items-center gap-3"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-primary/15 text-accent">
            <Users className="size-4" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-accent">Stage 01</p>
            <p className="font-display text-sm font-semibold text-white truncate">Team Registration</p>
            <p className="text-xs text-muted-foreground truncate">Squad roster &amp; time slot</p>
          </div>
        </div>

        {/* SVG Connector 1 (250ms -> 700ms, 450ms duration) */}
        <div className="hidden md:flex items-center justify-center w-16 lg:w-24" aria-hidden="true">
          <svg viewBox="0 0 120 20" className="w-full h-5 overflow-visible" fill="none">
            <line
              x1="4"
              y1="10"
              x2="112"
              y2="10"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="4"
              y1="10"
              x2="112"
              y2="10"
              stroke="rgb(var(--rushx-accent-rgb))"
              strokeWidth="2.2"
              strokeLinecap="round"
              style={lineStyle(250, 450)}
            />
            <circle
              cx="112"
              cy="10"
              r="3.2"
              fill="rgb(var(--rushx-accent-rgb))"
              style={{
                opacity: isHidden ? 0 : 1,
                transition: isAnimated ? "opacity 180ms ease-out 620ms" : "none",
              }}
            />
          </svg>
        </div>

        {/* Node 2: Automated Checkout / Slot Lock (650ms -> 1000ms, 350ms duration) */}
        <div
          style={nodeStyle(650, 350)}
          className="rounded-xl border border-primary/25 bg-[rgba(var(--rushx-primary-rgb),0.09)] px-4 py-3.5 flex items-center gap-3"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/20 text-white">
            <Lock className="size-4" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-accent">Stage 02</p>
            <p className="font-display text-sm font-semibold text-white truncate">Auto Checkout &amp; Slot Lock</p>
            <p className="text-xs text-muted-foreground truncate">Instant verified payment</p>
          </div>
        </div>

        {/* SVG Connector 2 (950ms -> 1400ms, 450ms duration) */}
        <div className="hidden md:flex items-center justify-center w-16 lg:w-24" aria-hidden="true">
          <svg viewBox="0 0 120 20" className="w-full h-5 overflow-visible" fill="none">
            <line
              x1="4"
              y1="10"
              x2="112"
              y2="10"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="4"
              y1="10"
              x2="112"
              y2="10"
              stroke="rgb(52, 211, 153)"
              strokeWidth="2.2"
              strokeLinecap="round"
              style={lineStyle(950, 450)}
            />
            <circle
              cx="112"
              cy="10"
              r="3.2"
              fill="rgb(52, 211, 153)"
              style={{
                opacity: isHidden ? 0 : 1,
                transition: isAnimated ? "opacity 180ms ease-out 1320ms" : "none",
              }}
            />
          </svg>
        </div>

        {/* Node 3: Live Admin Lobby & Room ID/Password (1200ms -> 1600ms, 400ms duration) */}
        <div
          style={nodeStyle(1200, 400)}
          className="rounded-xl border border-emerald-400/30 bg-emerald-500/[0.08] px-4 py-3.5 flex items-center gap-3"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
            <Radio className="size-4" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">Stage 03</p>
            <p className="font-display text-sm font-semibold text-white truncate">Live Lobby &amp; Room ID</p>
            <p className="text-xs text-muted-foreground truncate">Instant credentials release</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function HowItWorks({ showcase }: { showcase?: LiveShowcaseSummary }) {
  const { lang, t } = useLanguage()

  const dynamicStep1Body =
    showcase && showcase.activeScrimCount > 0 && lang === "en"
      ? `${showcase.activeScrimCount} live ${showcase.activeScrimCount === 1 ? "lobby" : "lobbies"} currently open${showcase.timeWindow ? ` (${showcase.timeWindow})` : ""}. Choose your time slot, map, and prize pool.`
      : t("step1_body", "Browse today's live lobbies managed by RushX admins. Choose your time slot, map, and prize pool.")

  const dynamicStep2Title =
    showcase?.minEntryFeeBdt
      ? lang === "bn"
        ? `এনট্রি ফি প্রদান করুন (৳${showcase.minEntryFeeBdt} থেকে)`
        : `Pay Entry (From ৳${showcase.minEntryFeeBdt})`
      : t("step2_title", "Instant Checkout")

  const steps = [
    {
      icon: CalendarClock,
      step: "01",
      title: t("step1_title", "Pick a Scrim"),
      body: dynamicStep1Body,
      actionHref: "#schedule",
      actionText: "View Schedule",
      onClick: (e: React.MouseEvent) => {
        const el = document.getElementById("schedule")
        if (el) {
          e.preventDefault()
          el.scrollIntoView({ behavior: "smooth" })
        }
      },
    },
    {
      icon: CreditCard,
      step: "02",
      title: dynamicStep2Title,
      body: t("step2_body", "Checkout with automated gateway or wallet balance. Payment is verified automatically in seconds."),
      actionHref: "#schedule",
      actionText: "Book Now",
      onClick: (e: React.MouseEvent) => {
        const el = document.getElementById("schedule")
        if (el) {
          e.preventDefault()
          el.scrollIntoView({ behavior: "smooth" })
        }
      },
    },
    {
      icon: KeyRound,
      step: "03",
      title: t("step3_title", "Get Room Details"),
      body: t("step3_body", "Enter your squad info. Room ID and password appear in your dashboard before match time."),
      actionHref: "/dashboard",
      actionText: "Go to Dashboard",
      onClick: undefined,
    },
    {
      icon: Swords,
      step: "04",
      title: t("step4_title", "Play & Win"),
      body: t("step4_body", "Drop in, top the lobby, and get your prize. Results and payouts published promptly after matches."),
      actionHref: "/results",
      actionText: "View Leaderboard",
      onClick: undefined,
    },
  ]

  return (
    <section id="how-it-works" className="border-y border-white/[0.06] bg-[#040814]/45 py-20" aria-labelledby="how-heading">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <SectionHeading
          eyebrow={t("how_eyebrow", "How It Works")}
          title={t("how_title", "From booking to booyah in 4 steps")}
          subtitle={t("how_subtitle", "The entire flow is automatic. Book, pay, play — no admins to chase.")}
        />

        <MatchFlowDiagram />

        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.step} className="h-full">
              <Reveal
                delay={i * 0.1}
                y={20}
                duration={0.55}
                blur={8}
                className="h-full"
              >
                <SpotlightCard className="h-full cursor-pointer">
                  <Link
                    href={s.actionHref}
                    onClick={s.onClick}
                    className="absolute inset-0 z-20 rounded-2xl"
                    aria-label={`${s.title} — ${s.actionText}`}
                  />
                  <div>
                    <span className="absolute right-0 -top-2 font-display text-3xl font-semibold text-white/15 group-hover:text-accent/40 transition-colors duration-200 tabular-nums" aria-hidden>
                      {s.step}
                    </span>
                    <s.icon className="mb-4 size-5 text-accent transition-transform duration-200 ease-out group-hover:scale-110" aria-hidden />
                    <h3 className="font-display text-lg font-semibold tracking-tight text-foreground group-hover:text-white transition-colors duration-200 flex items-center gap-1.5">
                      {s.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-white/[0.07] flex items-center justify-between text-xs font-semibold text-accent transition-colors">
                    <span>{s.actionText}</span>
                    <ChevronRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </SpotlightCard>
              </Reveal>
            </li>
          ))}
        </ol>

        <Reveal y={16} delay={0.12} duration={0.6} blur={8} className="mt-10 text-center">
          <Button asChild size="lg" variant="outline" className="dc-surface gap-2 rounded-xl font-semibold text-foreground hover:border-primary/45">
            <Link href="/tutorial">
              <KeyRound className="size-4 text-accent" />
              {t("watch_tutorial", "Watch Video Tutorial / কীভাবে বুক করবেন দেখুন")}
            </Link>
          </Button>
        </Reveal>
      </div>
    </section>
  )
}

export function WhyChooseUs({ showcase }: { showcase?: LiveShowcaseSummary }) {
  const { t } = useLanguage()

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 md:px-6" aria-labelledby="why-heading">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <VisualReveal
          duration={0.6}
          className="relative order-2 h-96 sm:h-[460px] md:h-[520px] lg:h-[560px] overflow-hidden rounded-3xl lg:order-1 shadow-2xl border border-[rgba(var(--rushx-soft-rgb),0.18)] bg-[#050a18] group"
        >
          <Image
            src="/images/sakura_warrior_1786871705952.jpg"
            alt="Free Fire Sakura Warrior under Blood Moon"
            fill
            className="object-cover object-[center_25%] transition-transform duration-700 ease-out group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 600px"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040814]/94 via-[#040814]/24 to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-radial-gradient from-transparent via-transparent to-[#040814]/55 pointer-events-none" />

          {/* Cleanly pinned bottom overlay card inside the image frame */}
          <div className="dc-surface absolute inset-x-4 bottom-4 z-10 p-4 rounded-2xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent">
                Elite Battleground
              </p>
              <p className="text-sm font-semibold text-white truncate">
                {showcase?.timeWindow ? `Daily High-Tier Scrims · ${showcase.timeWindow}` : "Daily High-Tier Scrims"}
              </p>
            </div>
            <ShieldCheck className="size-5 text-accent shrink-0" aria-hidden />
          </div>
        </VisualReveal>

        <div className="order-1 lg:order-2">
          <Reveal y={16} delay={0} duration={0.6} blur={8}>
            <p className="mb-3 font-display text-xs font-semibold uppercase tracking-[0.22em] text-accent">
              {t("features_eyebrow", "Why Choose Us")}
            </p>
          </Reveal>
          <Reveal y={16} delay={0.08} duration={0.6} blur={8}>
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance md:text-4xl">
              {t("features_title", "The lobby where grinders become champions")}
            </h2>
          </Reveal>
          <Reveal y={16} delay={0.16} duration={0.6} blur={8}>
            <ul className="mt-8 flex flex-col gap-5">
              {[
                [t("feat1_title", "Zero manual verification"), t("feat1_body", "Payments confirm instantly through automated gateway.")],
                [t("feat2_title", "Daily competitive lobbies"), t("feat2_body", "Scheduled competitive lobbies managed live by RushX admins.")],
                [t("feat3_title", "Results with receipts"), t("feat3_body", "Every match result is published with screenshots and kill counts.")],
                [t("feat4_title", "Moderated, competitive, clean"), t("feat4_body", "Dedicated moderators run every lobby so matches start on time.")],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-3.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-accent" aria-hidden />
                  <div>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function Faq({ showcase }: { showcase?: LiveShowcaseSummary }) {
  const { lang, t } = useLanguage()

  const faq1Answer =
    showcase?.minEntryFeeBdt && lang === "en"
      ? `Create an account, pick an open scrim from today's schedule, enter your squad details, and pay the listed entry fee (starting from ৳${showcase.minEntryFeeBdt}) via automated gateway or wallet balance. Your slot confirms immediately.`
      : t("faq1_a", "Create an account, pick an open scrim from today's schedule, enter your squad details, and pay via automated gateway or wallet balance. Your slot is confirmed automatically.")

  const faqs = [
    { q: t("faq1_q", "How do I book a scrim slot?"), a: faq1Answer },
    { q: t("faq2_q", "When do I get the Room ID and password?"), a: t("faq2_a", "Room credentials are published by our moderators 10-15 minutes before match start in your dashboard and sent via WhatsApp.") },
    { q: t("faq3_q", "What happens if the lobby is full?"), a: t("faq3_a", "Once a lobby reaches its max team slots, booking closes automatically. Check any other open time slots on the live schedule.") },
    { q: t("faq4_q", "How are prizes paid out?"), a: t("faq4_a", "Winners are published on the Results page with kills and screenshots. Prizes are sent directly to the team leader's payout wallet after verification.") },
    { q: t("faq5_q", "Can I get a refund?"), a: t("faq5_a", "If a scrim is cancelled by us, you get a full automatic refund. See our Refund Policy for details.") },
    { q: t("faq6_q", "Are emulator players allowed?"), a: t("faq6_a", "No. RushX Organization is mobile-only. Emulator players are banned without refund per our fair play rules.") },
  ]

  return (
    <section id="faq" className="border-t border-white/[0.06] bg-[#040814]/45 py-20" aria-labelledby="faq-heading">
      <div className="mx-auto max-w-3xl px-4 md:px-6">
        <SectionHeading eyebrow={t("faq_eyebrow", "FAQ")} title={t("faq_title", "Questions, answered")} />
        <Accordion multiple={false} className="flex flex-col gap-3">
          {faqs.map((f, i) => (
            <Reveal key={f.q} delay={i * 0.06} y={16} duration={0.55} blur={8}>
              <AccordionItem
                value={`item-${i}`}
                className="dc-surface rushx-box-splash rounded-2xl px-5 last:border-b hover:border-[rgba(var(--rushx-soft-rgb),0.36)] transition-colors duration-200"
              >
                <AccordionTrigger className="text-left font-semibold tracking-tight hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground flex flex-col gap-2">
                  <p>{f.a}</p>
                  {i === 0 && (
                    <div className="pt-1">
                      <Button asChild size="sm" variant="outline" className="rounded-xl text-xs gap-1.5">
                        <Link href="/tutorial">
                          <KeyRound className="size-3.5 text-accent" />
                          {t("watch_tutorial", "Watch Tutorial / কীভাবে বুক করবেন দেখুন")}
                        </Link>
                      </Button>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Reveal>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

export function Contact({ settings }: { settings?: { discordUrl?: string; facebookUrl?: string; supportWhatsapp?: string } }) {
  const { t } = useLanguage()
  const prefersReducedMotion = useReducedMotion()

  // Respect explicit empty string "" when admin removes WhatsApp support number
  const supportWhatsapp =
    settings && settings.supportWhatsapp !== undefined
      ? settings.supportWhatsapp.trim()
      : "+8801831510108"
  const cleanWaNumber = supportWhatsapp.replace(/[^0-9]/g, "")

  return (
    <section id="contact" className="mx-auto max-w-6xl px-4 py-20 md:px-6" aria-labelledby="contact-heading">
      <Reveal
        y={20}
        duration={0.6}
        blur={8}
        className="dc-surface rushx-box-splash relative overflow-hidden rounded-3xl p-8 md:p-12 shadow-2xl"
      >
        <div
          className="absolute -right-24 -top-24 size-72 rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, rgba(var(--rushx-primary-rgb), 0.2) 0%, rgba(var(--rushx-primary-rgb), 0) 68%)",
          }}
          aria-hidden
        />
        <div
          className="absolute -bottom-24 -left-24 size-72 rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, rgba(var(--rushx-accent-rgb), 0.16) 0%, rgba(var(--rushx-accent-rgb), 0) 68%)",
          }}
          aria-hidden
        />
        <div className="relative grid items-center gap-8 md:grid-cols-2">
          <div>
            <Reveal y={16} delay={0} duration={0.6} blur={8}>
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span
                  className="h-px w-6"
                  style={{
                    background: "linear-gradient(to right, transparent, rgba(var(--rushx-soft-rgb), 0.85))",
                  }}
                />
                <p className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                  {t("contact_eyebrow", "Support")}
                </p>
              </div>
            </Reveal>
            <Reveal y={16} delay={0.08} duration={0.6} blur={8}>
              <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-foreground">
                {t("contact_title", "Need Help? Talk to RushX Support")}
              </h2>
            </Reveal>
            <Reveal y={16} delay={0.16} duration={0.6} blur={8}>
              <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-muted-foreground text-pretty">
                {cleanWaNumber
                  ? t("contact_subtitle", "Connect with our team directly via Live Support or WhatsApp.")
                  : "Connect with our support team directly via Live Support."}
              </p>
            </Reveal>
          </div>
          <div className="flex flex-col gap-3">
            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}>
              <LiveSupportButton
                variant="cta"
                label={t("live_support", "Live Support")}
                className="w-full"
              />
            </motion.div>

            {cleanWaNumber && (
              <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}>
                <Button asChild size="lg" className="h-11 w-full justify-center gap-2.5 rounded-full font-display font-bold uppercase tracking-wider text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20">
                  <a href={`https://wa.me/${cleanWaNumber}`} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="size-4.5 text-white" />
                    <span>WhatsApp Support</span>
                  </a>
                </Button>
              </motion.div>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  )
}

