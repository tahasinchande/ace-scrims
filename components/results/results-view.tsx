"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import Image from "next/image"
import { formatTaka, formatDate, shiftYmdDate, sortScrimsAscending, todayDhaka } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Trophy,
  Crosshair,
  Medal,
  ExternalLink,
  Clock,
  Swords,
  Crown,
  Award,
  Star,
  Calendar,
  Layers,
  Sparkles,
  Archive,
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
} from "lucide-react"
import { useLanguage } from "@/lib/language"
import { resolveImageUrls } from "@/lib/image-url"
import { Reveal } from "@/components/site/reveal"
import type { ResultWithScrim } from "@/lib/queries/results"

export type LeaderboardEntry = {
  teamName: string
  wins: number
  totalKills: number
  totalPrizeBdt: number
}

export type ScrimSector = {
  id: string
  title: string
  startTime: string
  map: string
}

type LobbyGroup = {
  key: string
  scrimId: string | null
  title: string
  time: string
  map: string
  matchDate: string
  formattedDate: string
  results: ResultWithScrim[]
}

const medalColor = ["text-primary", "text-muted-foreground", "text-chart-3"]

function getDateLabel(ymd: string, bdToday: string, isBn: boolean): string {
  const formatted = formatDate(ymd)
  if (ymd === bdToday) {
    return isBn ? `আজ · ${formatted}` : `Today · ${formatted}`
  }
  if (ymd === shiftYmdDate(bdToday, -1)) {
    return isBn ? `গতকাল · ${formatted}` : `Yesterday · ${formatted}`
  }
  return formatted
}

function ResultLobbyCard({
  group,
  isBn,
  t,
  groupIdx = 0,
}: {
  group: LobbyGroup
  isBn: boolean
  t: (key: string, fallback?: string) => string
  groupIdx?: number
}) {
  return (
    <Reveal
      key={group.key}
      delay={Math.min(groupIdx, 5) * 0.05}
      y={18}
      duration={0.55}
      className="rounded-2xl border border-border/80 bg-secondary/10 overflow-hidden shadow-sm"
    >
      {/* Distinct Scrim Lobby Header with Prominent Scrim Date */}
      <div className="border-b border-border/70 bg-gradient-to-r from-secondary/80 via-secondary/40 to-transparent p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <Swords className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  SCRIM LOBBY
                </span>
                {group.formattedDate && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                    <Calendar className="size-3" />
                    {group.formattedDate}
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-foreground truncate">
                {group.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary font-bold gap-1 text-xs py-1">
              <Clock className="size-3.5" />
              {group.time}
            </Badge>
            <Badge variant="secondary" className="text-xs py-1">
              {group.results.length} {group.results.length === 1 ? "Result" : "Results"}
            </Badge>
          </div>
        </div>
      </div>

      {/* Results inside this Lobby */}
      <div className="p-4 sm:p-5 flex flex-col gap-4">
        {group.results.map((r) => {
          const isChampion = r.category?.includes("Champion") || r.placement === 1
          const isRunnerUp = r.category?.includes("Runner-up") || r.placement === 2
          const isSecondRunnerUp = r.category?.includes("Second Runner-up") || r.placement === 3
          const isThirdRunnerUp = r.category?.includes("Third Runner-up") || r.placement === 4
          const isMvp = r.category?.includes("MVP") || Boolean(r.mvpPlayerName)

          const rawImgs =
            Array.isArray(r.imageUrls) && r.imageUrls.length > 0
              ? (r.imageUrls as string[])
              : r.screenshotUrl
                ? [r.screenshotUrl]
                : []
          const imgs = resolveImageUrls(rawImgs)

          return (
            <div
              key={r.id}
              className={`glass flex flex-col gap-3 rounded-xl p-4 sm:p-5 border transition-all ${
                isChampion
                  ? "border-amber-500/50 bg-amber-500/5 shadow-md"
                  : isRunnerUp
                    ? "border-slate-400/40 bg-slate-400/5"
                    : isSecondRunnerUp
                      ? "border-amber-700/40 bg-amber-700/5"
                      : "border-border/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isChampion ? (
                    <Crown className="size-5 shrink-0 text-amber-400" />
                  ) : isRunnerUp ? (
                    <Medal className="size-5 shrink-0 text-slate-300" />
                  ) : isSecondRunnerUp ? (
                    <Medal className="size-5 shrink-0 text-amber-600" />
                  ) : isThirdRunnerUp ? (
                    <Award className="size-5 shrink-0 text-primary" />
                  ) : isMvp ? (
                    <Star className="size-5 shrink-0 text-amber-400" />
                  ) : (
                    <Trophy className="size-5 shrink-0 text-primary" />
                  )}

                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base sm:text-lg text-foreground truncate">
                      {r.winningTeam}
                    </h3>
                  </div>

                  {r.category && (
                    <Badge
                      variant="outline"
                      className={`text-xs font-bold ${
                        isChampion
                          ? "border-amber-500/50 text-amber-400 bg-amber-500/10"
                          : isRunnerUp
                            ? "border-slate-400/50 text-slate-300 bg-slate-400/10"
                            : isSecondRunnerUp
                              ? "border-amber-700/50 text-amber-500 bg-amber-700/10"
                              : "border-primary/40 text-primary bg-primary/10"
                      }`}
                    >
                      {r.category}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {r.prizeBdt > 0 && (
                    <span className="font-display text-base font-bold text-amber-400 bg-amber-400/10 border border-amber-400/30 px-2.5 py-0.5 rounded-lg">
                      {formatTaka(r.prizeBdt)}
                    </span>
                  )}
                </div>
              </div>

              {/* MVP Callout if available */}
              {r.mvpPlayerName && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300 font-semibold w-fit">
                  <Star className="size-3.5 text-amber-400" />
                  <span>
                    MVP Player: <strong>{r.mvpPlayerName}</strong>{" "}
                    {r.mvpTeamName ? `(${r.mvpTeamName})` : ""}
                  </span>
                </div>
              )}

              {/* Stats Row with Scrim Date */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground border-t border-border/40 pt-2">
                <span className="flex items-center gap-1 font-medium">
                  <Crosshair className="size-3.5 text-primary" />
                  <strong>{r.kills ?? 0}</strong> {isBn ? "কিলস" : "kills"}
                </span>
                <span>
                  Placement: <strong>#{r.placement ?? 1}</strong>
                </span>
                {r.matchDate && (
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground/90">
                    <Calendar className="size-3 text-amber-400" />
                    Scrim Date: <strong>{formatDate(r.matchDate)}</strong>
                  </span>
                )}
              </div>

              {/* Screenshots / Banner Proofs */}
              {imgs.length > 0 && (
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {imgs.map((url, i) => (
                    <div
                      key={i}
                      className="relative group overflow-hidden rounded-xl border border-border/80 bg-black/50"
                    >
                      <Image
                        src={url || "/placeholder.svg"}
                        alt={`Result banner ${i + 1} — ${r.winningTeam}`}
                        width={640}
                        height={360}
                        unoptimized
                        className="w-full h-44 object-cover rounded-xl transition-transform duration-300 group-hover:scale-105"
                      />
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-semibold gap-1.5"
                      >
                        <ExternalLink className="size-4" />
                        {t("view_full_image", "View Full Image Proof")}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Reveal>
  )
}

export function ResultsView({
  recent = [],
  leaderboard = [],
  todayBd,
}: {
  recent: ResultWithScrim[]
  scrimSectors?: ScrimSector[]
  leaderboard: LeaderboardEntry[]
  todayBd?: string
}) {
  const { lang, t } = useLanguage()
  const isBn = lang === "bn"
  const bdToday = todayBd || todayDhaka()

  // Group all non-expired results (last 3 days) strictly by individual scrim lobby & scrim matchDate
  const allLobbyGroups: LobbyGroup[] = useMemo(() => {
    const map = new Map<string, LobbyGroup>()

    for (const r of recent ?? []) {
      const normalizedDate =
        typeof r.matchDate === "string" && r.matchDate.trim()
          ? r.matchDate.trim().slice(0, 10)
          : bdToday
      const lobbyKey = `${r.scrimId || r.scrimTitle || "match"}__${normalizedDate}`

      if (!map.has(lobbyKey)) {
        map.set(lobbyKey, {
          key: lobbyKey,
          scrimId: r.scrimId || null,
          title: r.scrimTitle || "Daily Scrim Lobby",
          time: r.scrimTime || "Match Slot",
          map: r.scrimMap || "",
          matchDate: normalizedDate,
          formattedDate: formatDate(normalizedDate),
          results: [],
        })
      }

      map.get(lobbyKey)!.results.push(r)
    }

    for (const group of map.values()) {
      group.results.sort((a, b) => {
        const catWeight = (item: ResultWithScrim) => {
          if (item.category?.includes("Champion") || item.placement === 1) return 1
          if (item.category?.includes("Runner-up") || item.placement === 2) return 2
          if (item.category?.includes("Second Runner-up") || item.placement === 3) return 3
          if (item.category?.includes("Third Runner-up") || item.placement === 4) return 4
          if (item.category?.includes("MVP")) return 5
          return 10 + (item.placement || 99)
        }
        return catWeight(a) - catWeight(b)
      })
    }

    // Sort ascending by scrim time/room within the same date, and newest date first overall
    const sorted = sortScrimsAscending(
      Array.from(map.values()).map((g) => ({
        ...g,
        startTime: g.time,
        id: g.scrimId,
        scrimDate: "",
      }))
    ) as unknown as LobbyGroup[]

    return sorted.sort((a, b) => b.matchDate.localeCompare(a.matchDate))
  }, [recent, bdToday])

  // Distinct dates that currently have published results (newest first)
  const datesWithResults = useMemo(() => {
    const set = new Set<string>()
    for (const g of allLobbyGroups) {
      if (g.matchDate) set.add(g.matchDate)
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [allLobbyGroups])

  // Primary "Latest Date": today if it has results, otherwise the newest available date in the 3-day window
  const latestDate = datesWithResults[0] || bdToday

  // Last 3 Days archive dates (always includes last 3 Bangladesh days; also includes day -3 if still within 72h with results)
  const archiveDates = useMemo(() => {
    const base = [bdToday, shiftYmdDate(bdToday, -1), shiftYmdDate(bdToday, -2)]
    const set = new Set<string>(base)
    for (const d of datesWithResults) {
      set.add(d)
    }
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 4)
  }, [bdToday, datesWithResults])

  // Map date -> lobby groups on that date
  const groupsByDate = useMemo(() => {
    const record: Record<string, LobbyGroup[]> = {}
    for (const g of allLobbyGroups) {
      if (!record[g.matchDate]) record[g.matchDate] = []
      record[g.matchDate].push(g)
    }
    return record
  }, [allLobbyGroups])

  const latestGroups = useMemo(
    () => groupsByDate[latestDate] ?? [],
    [groupsByDate, latestDate]
  )

  // View state: Primary "latest" mode vs interactive 3-step "archive" mode
  const [viewMode, setViewMode] = useState<"latest" | "archive">("latest")
  const [selectedLatestLobby, setSelectedLatestLobby] = useState<string>("all")

  // Result Archive 3-step drill-down state:
  // Step 1: select date (last 3 days) -> Step 2: select scrim name -> Step 3: view full result
  const [archiveDate, setArchiveDate] = useState<string>(
    datesWithResults[0] || bdToday
  )
  const [archiveScrimKey, setArchiveScrimKey] = useState<string | null>(null)

  const filteredLatestGroups = useMemo(() => {
    if (selectedLatestLobby === "all") return latestGroups
    return latestGroups.filter(
      (g) => g.key === selectedLatestLobby || g.scrimId === selectedLatestLobby
    )
  }, [latestGroups, selectedLatestLobby])

  const archiveDateGroups = useMemo(
    () => groupsByDate[archiveDate] ?? [],
    [groupsByDate, archiveDate]
  )

  const selectedArchiveGroup = useMemo(() => {
    if (!archiveScrimKey) return null
    return archiveDateGroups.find((g) => g.key === archiveScrimKey) ?? null
  }, [archiveDateGroups, archiveScrimKey])

  function openArchiveMode() {
    setViewMode("archive")
    const defaultDate =
      datesWithResults.find((d) => d !== latestDate) || datesWithResults[0] || bdToday
    setArchiveDate(defaultDate)
    setArchiveScrimKey(null)
  }

  function returnToLatest() {
    setViewMode("latest")
    setSelectedLatestLobby("all")
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className="rushx-hero-fade font-display text-sm font-semibold uppercase tracking-widest text-primary flex items-center gap-1.5"
            style={{ animationDelay: "0ms" }}
          >
            <Sparkles className="size-4" />
            {t("results_eyebrow", "PROVED WINNERS & MATCH RESULTS")}
          </p>
          <h1
            className="rushx-hero-fade font-display text-3xl font-bold uppercase tracking-wide text-balance md:text-4xl text-foreground"
            style={{ animationDelay: "80ms" }}
          >
            {t("results_title", "Match Results & Leaderboard")}
          </h1>
          <p
            className="rushx-hero-fade mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground"
            style={{ animationDelay: "160ms" }}
          >
            {t(
              "results_subtitle",
              "Verified scrim match results with official scrim dates, screenshot proofs, and a 3-day interactive result archive."
            )}
          </p>
        </div>

        <div className="rushx-hero-fade flex flex-wrap items-center gap-2.5" style={{ animationDelay: "200ms" }}>
          <Button
            type="button"
            variant={viewMode === "archive" ? "default" : "outline"}
            onClick={() => (viewMode === "archive" ? returnToLatest() : openArchiveMode())}
            className={`h-11 rounded-xl px-4 font-display text-sm font-bold uppercase gap-2 cursor-pointer ${
              viewMode === "archive"
                ? "glow-primary"
                : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
            }`}
          >
            {viewMode === "archive" ? (
              <>
                <ArrowLeft className="size-4" />
                <span>{isBn ? "সর্বশেষ ফলাফল" : "Latest Results"}</span>
              </>
            ) : (
              <>
                <Archive className="size-4" />
                <span>{isBn ? "রেজাল্ট আর্কাইভ (৩ দিন)" : "Result Archive"}</span>
              </>
            )}
          </Button>

          <Link
            href="/scrims"
            className="glow-primary inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-display text-sm font-bold uppercase text-primary-foreground transition-all duration-[180ms] ease-out hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <Swords className="size-4" />
            <span>{isBn ? "স্ক্রিমসমূহ ব্রাউজ করুন" : "Browse Scrims"}</span>
          </Link>
        </div>
      </header>

      {/* Primary Mode Switcher Bar: Latest Date Results vs 3-Day Result Archive */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-secondary/20 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={returnToLatest}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase tracking-wide transition-all cursor-pointer ${
              viewMode === "latest"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Trophy className="size-3.5" />
            <span>{isBn ? "সর্বশেষ ফলাফল" : "Latest Results"}</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                viewMode === "latest"
                  ? "bg-black/20 text-primary-foreground"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              {formatDate(latestDate)}
            </span>
          </button>

          <button
            type="button"
            onClick={openArchiveMode}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase tracking-wide transition-all cursor-pointer ${
              viewMode === "archive"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Archive className="size-3.5" />
            <span>{isBn ? "রেজাল্ট আর্কাইভ" : "Result Archive"}</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                viewMode === "archive"
                  ? "bg-black/20 text-primary-foreground"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              {isBn ? "গত ৩ দিন" : "Last 3 Days"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Calendar className="size-3.5 text-amber-400" />
          <span>
            {isBn
              ? "ফলাফল ৩ দিন (৭২ ঘণ্টা) আর্কাইভে সংরক্ষিত থাকে (বাংলাদেশ সময়)।"
              : "Published results stay archived for 3 days (72h · BD Time) before auto-cleanup."}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        {/* Left Primary Column: Latest Results OR 3-Step Result Archive */}
        <section aria-label="Scrim match results" className="flex flex-col gap-6">
          {viewMode === "latest" ? (
            <>
              {/* Active Latest Date Header & Lobby Filter */}
              {latestGroups.length > 0 && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/40 font-bold gap-1.5 px-3 py-1 text-xs">
                        <Calendar className="size-3.5" />
                        {getDateLabel(latestDate, bdToday, isBn)}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {latestGroups.length}{" "}
                        {latestGroups.length === 1 ? "scrim lobby" : "scrim lobbies"} published
                      </span>
                    </div>
                  </div>

                  {latestGroups.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1 flex items-center gap-1">
                        <Layers className="size-3.5" /> Filter Lobby:
                      </span>
                      <Button
                        size="sm"
                        variant={selectedLatestLobby === "all" ? "default" : "outline"}
                        onClick={() => setSelectedLatestLobby("all")}
                        className="h-8 text-xs font-semibold rounded-lg"
                      >
                        All Lobbies ({latestGroups.length})
                      </Button>
                      {latestGroups.map((group) => (
                        <Button
                          key={group.key}
                          size="sm"
                          variant={selectedLatestLobby === group.key ? "default" : "outline"}
                          onClick={() => setSelectedLatestLobby(group.key)}
                          className="h-8 text-xs font-semibold rounded-lg gap-1.5"
                        >
                          <Clock className="size-3" />
                          <span>{group.title}</span>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {latestGroups.length === 0 ? (
                <Reveal
                  y={16}
                  duration={0.55}
                  className="glass flex flex-col items-center justify-center gap-4 rounded-2xl p-12 text-center border border-border/70"
                >
                  <Trophy className="size-12 text-muted-foreground/30" />
                  <div>
                    <h3 className="font-display text-lg font-bold uppercase text-foreground">
                      {isBn ? "এখনো কোনো ফলাফল প্রকাশিত হয়নি" : "No Match Results Published Yet"}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground max-w-md">
                      {isBn
                        ? "আজকের ম্যাচগুলো সম্পন্ন হলে এখানে তারিখ ও লবি অনুযায়ী বিজয়ীদের তালিকা ও প্রুফ স্ক্রিনশট প্রকাশিত হবে।"
                        : "Once today's matches conclude, official winner standings and verified proofs will appear here with the exact scrim date."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openArchiveMode}
                    className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  >
                    <Archive className="size-3.5" />
                    {isBn ? "গত ৩ দিনের আর্কাইভ দেখুন" : "Check 3-Day Result Archive"}
                  </Button>
                </Reveal>
              ) : (
                <div className="flex flex-col gap-6">
                  {filteredLatestGroups.map((group, groupIdx) => (
                    <ResultLobbyCard
                      key={group.key}
                      group={group}
                      isBn={isBn}
                      t={t}
                      groupIdx={groupIdx}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            /* Interactive 3-Step Result Archive Flow */
            <div className="flex flex-col gap-6">
              {/* Step 1: Select Date (Last 3 Days) */}
              <div className="rounded-2xl border border-primary/30 bg-secondary/15 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Archive className="size-3.5" />
                      {isBn ? "ধাপ ১ · তারিখ নির্বাচন করুন (গত ৩ দিন)" : "Step 1 · Select Date (Last 3 Days)"}
                    </p>
                    <h2 className="font-display text-lg font-bold uppercase text-foreground mt-0.5">
                      {isBn ? "রেজাল্ট আর্কাইভ ব্রাউজ করুন" : "Browse 3-Day Result Archive"}
                    </h2>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={returnToLatest}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <ArrowLeft className="size-3.5" />
                    {isBn ? "সর্বশেষ ফলাফলে ফিরুন" : "Back to Latest Results"}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {archiveDates.map((d) => {
                    const count = (groupsByDate[d] ?? []).length
                    const isSelected = archiveDate === d
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setArchiveDate(d)
                          setArchiveScrimKey(null)
                        }}
                        className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-primary bg-primary/15 shadow-sm"
                            : "border-border/80 bg-background/50 hover:border-primary/40 hover:bg-secondary/40"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                            <Calendar
                              className={`size-3.5 ${isSelected ? "text-primary" : "text-amber-400"}`}
                            />
                            {getDateLabel(d, bdToday, isBn)}
                          </span>
                          {isSelected && <CheckCircle2 className="size-4 text-primary shrink-0" />}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {count > 0
                            ? `${count} ${count === 1 ? "scrim lobby" : "scrim lobbies"} archived`
                            : isBn
                              ? "কোনো ফলাফল নেই"
                              : "No archived results"}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Step 2: Select Scrim Name played on the selected Date */}
              <div className="rounded-2xl border border-border/80 bg-secondary/10 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Swords className="size-3.5" />
                      {isBn
                        ? `ধাপ ২ · স্ক্রিম নির্বাচন করুন (${formatDate(archiveDate)})`
                        : `Step 2 · Select Scrim Name (${formatDate(archiveDate)})`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {archiveDateGroups.length > 0
                        ? isBn
                          ? "সম্পূর্ণ ফলাফল ও লিডারবোর্ড দেখতে নিচের যেকোনো স্ক্রিম নির্বাচন করুন।"
                          : "Choose a scrim below to view its full standings, winners, and screenshot proofs."
                        : isBn
                          ? "এই তারিখের জন্য কোনো আর্কাইভ ফলাফল পাওয়া যায়নি।"
                          : `No archived results for ${formatDate(archiveDate)}.`}
                    </p>
                  </div>
                  {selectedArchiveGroup && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setArchiveScrimKey(null)}
                      className="h-7 text-xs text-primary"
                    >
                      {isBn ? "সব স্ক্রিম তালিকা" : "Change Scrim"}
                    </Button>
                  )}
                </div>

                {archiveDateGroups.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/70 bg-background/40 py-10 px-4 text-center">
                    <Calendar className="size-9 mx-auto text-muted-foreground/40 mb-2" />
                    <p className="font-display text-sm font-bold uppercase text-foreground">
                      {isBn
                        ? `${formatDate(archiveDate)}-এর কোনো আর্কাইভ ফলাফল নেই`
                        : `No archived results for ${formatDate(archiveDate)}`}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isBn
                        ? "অন্য তারিখ নির্বাচন করুন অথবা সর্বশেষ ফলাফলে ফিরে যান।"
                        : "Pick another date above or return to Latest Results."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {archiveDateGroups.map((group) => {
                      const isChosen = archiveScrimKey === group.key
                      return (
                        <button
                          key={group.key}
                          type="button"
                          onClick={() => setArchiveScrimKey(group.key)}
                          className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                            isChosen
                              ? "border-primary bg-primary/15 shadow-sm"
                              : "border-border/80 bg-background/60 hover:border-primary/40 hover:bg-secondary/40"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold uppercase text-foreground truncate">
                              {group.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1 text-primary font-semibold">
                                <Clock className="size-3" /> {group.time}
                              </span>
                              <span>·</span>
                              <span>
                                {group.results.length}{" "}
                                {group.results.length === 1 ? "result" : "results"}
                              </span>
                            </div>
                          </div>
                          <ChevronRight
                            className={`size-4 shrink-0 transition-transform ${
                              isChosen
                                ? "text-primary translate-x-0.5"
                                : "text-muted-foreground group-hover:translate-x-0.5"
                            }`}
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Render Selected Archived Scrim Result */}
              {selectedArchiveGroup && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Trophy className="size-3.5" />
                      Step 3 · Archived Result — {selectedArchiveGroup.formattedDate} ·{" "}
                      {selectedArchiveGroup.title}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={returnToLatest}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <ArrowLeft className="size-3.5" />
                      {isBn ? "সর্বশেষ ফলাফলে ফিরুন" : "Switch to Latest Results"}
                    </Button>
                  </div>
                  <ResultLobbyCard
                    group={selectedArchiveGroup}
                    isBn={isBn}
                    t={t}
                    groupIdx={0}
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* Leaderboard Column */}
        <Reveal delay={0.1} y={18} duration={0.62}>
          <aside aria-label="Team leaderboard" className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">
              {isBn ? "শীর্ষ বিজয়ী স্কোয়াড" : "Top Teams Leaderboard"}
            </h2>
            <div className="glass rounded-2xl p-2 border border-border/80">
              {(leaderboard ?? []).length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                  <Medal className="size-8 text-muted-foreground/40" />
                  <div>
                    <p className="font-display text-sm font-bold uppercase text-foreground">
                      {isBn ? "এখনো কোনো ফলাফল প্রকাশিত হয়নি" : "No match results published yet"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {isBn
                        ? "ফলাফল প্রকাশিত হওয়ার সাথে সাথে লিডারবোর্ড র‍্যাংকিং আপডেট হবে।"
                        : "The team leaderboard will update automatically as verified match results are published."}
                    </p>
                  </div>
                </div>
              ) : (
                <ol className="flex flex-col">
                  {leaderboard.map((team, i) => (
                    <li
                      key={team.teamName}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-secondary/50"
                    >
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center font-display text-sm font-bold ${
                          i < 3 ? medalColor[i] : "text-muted-foreground"
                        }`}
                      >
                        {i < 3 ? <Medal className="size-5" /> : `#${i + 1}`}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display font-bold">{team.teamName}</p>
                        <p className="text-xs text-muted-foreground">
                          {team.wins ?? 0}{" "}
                          {isBn ? "টি জয়" : team.wins === 1 ? "win" : "wins"} ·{" "}
                          {team.totalKills ?? 0} {isBn ? "কিলস" : "kills"}
                        </p>
                      </div>
                      <span className="font-display text-sm font-bold text-primary">
                        {formatTaka(team.totalPrizeBdt ?? 0)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </aside>
        </Reveal>
      </div>
    </main>
  )
}
