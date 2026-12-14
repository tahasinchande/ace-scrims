import { requireUser } from "@/lib/session"
import { getUserBookings } from "@/lib/queries/dashboard"
import { Badge } from "@/components/ui/badge"
import { bdt, formatDate } from "@/lib/format"
import { Trophy, Calendar, Archive } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"
export const metadata = { title: "My Results — RushX Organization" }

export default async function MyResultsPage() {
  const user = await requireUser()
  const bookings = await getUserBookings(user.id)
  const withResults = bookings.filter((b) => b.result)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight">My Results</h1>
          <p className="mt-1 text-sm text-muted-foreground">Matches where your team took the Booyah.</p>
        </div>
        <Link
          href="/results"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3.5 text-xs font-bold uppercase text-primary hover:bg-primary/20 transition-colors"
        >
          <Archive className="size-3.5" />
          All Results &amp; 3-Day Archive
        </Link>
      </div>

      {withResults.length === 0 ? (
        <div className="dc-surface flex flex-col items-center gap-3 rounded-2xl py-16 text-center">
          <Trophy className="size-10 text-muted-foreground" aria-hidden />
          <p className="font-display text-xl font-bold uppercase">No wins recorded yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            When a moderator publishes a result for your team, it appears here with the scrim date and prize status.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {withResults.map((b) => (
            <article key={b.id} className="dc-surface rushx-box-splash flex flex-col gap-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Trophy className="size-5 shrink-0 text-amber-400" aria-hidden />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display font-bold">{b.scrim?.title ?? "Scrim"}</p>
                      {b.result?.matchDate && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          <Calendar className="size-3" />
                          {formatDate(b.result.matchDate)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Team {b.teamName}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="border-success/30 capitalize text-success">
                  Prize {b.result?.prizeStatus}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="dc-metric-cell rounded-xl px-2 py-2.5">
                  <p className="font-display text-lg font-bold tabular-nums">#{b.result?.placement ?? 1}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Placement</p>
                </div>
                <div className="dc-metric-cell rounded-xl px-2 py-2.5">
                  <p className="font-display text-lg font-bold tabular-nums">{b.result?.kills ?? 0}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Kills</p>
                </div>
                <div className="dc-metric-cell rounded-xl px-2 py-2.5">
                  <p className="font-display text-lg font-bold text-emerald-400 tabular-nums">{bdt(b.result?.prizeBdt ?? 0)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Prize</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
