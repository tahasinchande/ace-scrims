import Link from "next/link"
import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/session"
import { isAdminOrOwner } from "@/lib/roles"
import { getAdminStats, getAdminPayments } from "@/lib/queries/admin"
import { Swords, KeyRound } from "lucide-react"
import { AdminOverviewRecentPayments } from "@/components/admin/admin-overview-recent-payments"
import { AdminKpiGrid, type AdminKpiCardItem } from "@/components/admin/admin-kpi-grid"
import { Reveal } from "@/components/site/reveal"

export const dynamic = "force-dynamic"
export const metadata = { title: "Admin Overview — RushX Organization" }

export default async function AdminOverviewPage() {
  const user = await getSessionUser()
  if (!isAdminOrOwner(user?.role)) redirect("/admin/scrims")

  const [stats, recentPayments] = await Promise.all([getAdminStats(), getAdminPayments()])

  const kpiCards: AdminKpiCardItem[] = [
    { id: "revenue-today", label: "Today's Revenue", value: stats.revenueToday, isCurrency: true, iconName: "revenueToday", accent: "text-emerald-400" },
    { id: "bookings-today", label: "Today's Bookings", value: stats.bookingsToday, iconName: "bookingsToday", accent: "text-cyan-300" },
    { id: "total-users", label: "Total Users", value: stats.totalUsers, iconName: "totalUsers", accent: "text-violet-300" },
    { id: "total-bookings", label: "Total Bookings", value: stats.totalBookings, iconName: "totalBookings", accent: "text-cyan-300" },
    { id: "revenue-all", label: "All-time Revenue", value: stats.revenueAll, isCurrency: true, iconName: "revenueAll", accent: "text-emerald-400" },
    { id: "active-scrims", label: "Active Scrims", value: stats.activeScrims, iconName: "activeScrims", accent: "text-violet-300" },
  ]

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="rushx-hero-fade font-display text-2xl font-bold uppercase tracking-wide text-white"
            style={{ animationDelay: "0ms" }}
          >
            Overview
          </h1>
          <p
            className="rushx-hero-fade text-sm text-slate-400"
            style={{ animationDelay: "80ms" }}
          >
            Platform analytics and recent operations at a glance.
          </p>
        </div>
        <div
          className="rushx-hero-fade flex flex-wrap items-center gap-2.5"
          style={{ animationDelay: "140ms" }}
        >
          <Link
            href="/admin/scrims?tab=room1"
            className="rushx-btn-splash inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/12 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-cyan-200 transition-all duration-[180ms] ease-out hover:bg-cyan-500/20 hover:text-white active:scale-[0.98]"
          >
            <KeyRound className="size-4 text-cyan-300" />
            Room 1 Lobbies
          </Link>
          <Link
            href="/admin/scrims"
            className="rushx-btn-splash inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/14 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-violet-100 transition-all duration-[180ms] ease-out hover:bg-violet-500/24 hover:text-white active:scale-[0.98]"
          >
            <Swords className="size-4 text-violet-300" />
            Manage Scrims
          </Link>
        </div>
      </header>

      <AdminKpiGrid items={kpiCards} />

      <Reveal delay={0.12} y={16} duration={0.5}>
        <AdminOverviewRecentPayments payments={recentPayments.slice(0, 15) as any} />
      </Reveal>
    </div>
  )
}

