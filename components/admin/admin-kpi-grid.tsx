"use client"

import { useEffect, useRef, useState } from "react"
import {
  BanknoteIcon,
  CalendarCheck,
  Users,
  Ticket,
  Wallet,
  Swords,
} from "lucide-react"
import { formatTaka } from "@/lib/format"

export type AdminKpiIconName =
  | "revenueToday"
  | "bookingsToday"
  | "totalUsers"
  | "totalBookings"
  | "revenueAll"
  | "activeScrims"

export type AdminKpiCardItem = {
  id: string
  label: string
  value: number
  isCurrency?: boolean
  iconName: AdminKpiIconName
  accent: string
}

const ICON_MAP: Record<AdminKpiIconName, React.ComponentType<{ className?: string }>> = {
  revenueToday: BanknoteIcon,
  bookingsToday: CalendarCheck,
  totalUsers: Users,
  totalBookings: Ticket,
  revenueAll: Wallet,
  activeScrims: Swords,
}

function CountUpValue({
  target,
  isCurrency = false,
  delayMs = 0,
}: {
  target: number
  isCurrency?: boolean
  delayMs?: number
}) {
  const [display, setDisplay] = useState<number>(target)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (reduced || target <= 0 || hasAnimatedRef.current) {
      setDisplay(target)
      return
    }

    hasAnimatedRef.current = true
    setDisplay(0)

    let rafId: number | null = null
    let startTime: number | null = null
    const duration = 800

    const timeoutId = window.setTimeout(() => {
      const step = (timestamp: number) => {
        if (startTime === null) startTime = timestamp
        const elapsed = timestamp - startTime
        const progress = Math.min(1, elapsed / duration)
        // Smooth ease-out cubic curve
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplay(Math.round(target * eased))

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step)
        } else {
          setDisplay(target)
        }
      }
      rafId = window.requestAnimationFrame(step)
    }, delayMs)

    return () => {
      window.clearTimeout(timeoutId)
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [target, delayMs])

  return <>{isCurrency ? formatTaka(display) : display.toLocaleString()}</>
}

export function AdminKpiGrid({ items }: { items: AdminKpiCardItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
      {items.map((card, index) => {
        const Icon = ICON_MAP[card.iconName]
        const staggerDelay = index * 60

        return (
          <div
            key={card.id}
            style={{ animationDelay: `${staggerDelay}ms` }}
            className="rushx-admin-kpi-enter dc-surface dc-card-hover rushx-box-splash flex flex-col gap-2.5 rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">{card.label}</p>
              <Icon className={`size-4 ${card.accent}`} />
            </div>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              <CountUpValue
                target={card.value}
                isCurrency={card.isCurrency}
                delayMs={staggerDelay}
              />
            </p>
          </div>
        )
      })}
    </div>
  )
}
