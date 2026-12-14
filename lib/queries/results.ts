import "server-only"

import { db } from "@/lib/db"
import { results, scrims } from "@/lib/db/schema"
import { desc, eq, gte, lt, or, sql, and } from "drizzle-orm"
import { getBangladeshActiveDate, ALL_STANDARD_SCRIM_DEFINITIONS } from "./scrims"
import { findStandardScrimDefinition } from "@/lib/room-multiplier"
import { resolveImageUrl, resolveImageUrls } from "@/lib/image-url"
import { shiftYmdDate } from "@/lib/format"

export const RESULT_RETENTION_DAYS = 3
export const RESULT_RETENTION_MS = RESULT_RETENTION_DAYS * 24 * 60 * 60 * 1000

const PRUNE_COOLDOWN_MS = 60_000
let lastPruneTimestamp = 0

export type ResultWithScrim = typeof results.$inferSelect & {
  scrimTitle: string | null
  scrimTime: string | null
  scrimMap: string | null
}

export type ResultRetentionWindow = {
  todayBd: string
  cutoffTimestamp: Date
  cutoffMatchDate: string
  archiveDates: string[]
}

/**
 * Computes the exact 3-day (72-hour) retention window anchored to Bangladesh Standard Time (Asia/Dhaka / UTC+6).
 * Results older than 72 hours or whose scrim matchDate is older than 3 days are considered expired.
 */
export function getResultRetentionWindow(now: Date = new Date()): ResultRetentionWindow {
  const todayBd = getBangladeshActiveDate(now)
  const cutoffTimestamp = new Date(now.getTime() - RESULT_RETENTION_MS)
  const cutoffMatchDate = shiftYmdDate(todayBd, -RESULT_RETENTION_DAYS)
  const archiveDates = [
    todayBd,
    shiftYmdDate(todayBd, -1),
    shiftYmdDate(todayBd, -2),
  ]

  return {
    todayBd,
    cutoffTimestamp,
    cutoffMatchDate,
    archiveDates,
  }
}

/** Backwards-compatible helper returning the 3-day (72-hour) retention cutoff Date. */
export async function getActiveResultCutoffDate(): Promise<Date> {
  return getResultRetentionWindow().cutoffTimestamp
}

/** Helper to resolve scrim details from standard/multiplied definitions if not found in db */
function resolveScrimDetails(scrimId: string | null) {
  if (!scrimId) return null
  const exact = findStandardScrimDefinition(scrimId)
  if (exact) return exact
  return ALL_STANDARD_SCRIM_DEFINITIONS.find(
    (d) => d.id === scrimId || d.slug === scrimId || scrimId.includes(d.slug)
  )
}

/**
 * Automatically deletes published results older than 3 days (72 hours) from the results table.
 * Strictly leaves bookings, payments, scrims, and Historical Data intact.
 * Uses a lightweight 60-second cooldown during regular reads unless `{ force: true }` is passed.
 */
export async function pruneExpiredResults(options?: { force?: boolean }): Promise<{
  ok: boolean
  deletedCount: number
  skipped?: boolean
  cutoffDate: string
}> {
  const now = new Date()
  const { cutoffTimestamp, cutoffMatchDate } = getResultRetentionWindow(now)

  if (!options?.force && now.getTime() - lastPruneTimestamp < PRUNE_COOLDOWN_MS) {
    return {
      ok: true,
      deletedCount: 0,
      skipped: true,
      cutoffDate: cutoffMatchDate,
    }
  }

  try {
    lastPruneTimestamp = now.getTime()
    const deleted = await db
      .delete(results)
      .where(or(lt(results.createdAt, cutoffTimestamp), lt(results.matchDate, cutoffMatchDate)))
      .returning({ id: results.id })

    if (deleted.length > 0) {
      console.log(
        `[Results Auto-Cleanup] Purged ${deleted.length} expired result(s) older than ${RESULT_RETENTION_DAYS} days (cutoff ${cutoffMatchDate}).`
      )
    }

    return {
      ok: true,
      deletedCount: deleted.length,
      cutoffDate: cutoffMatchDate,
    }
  } catch (err) {
    console.warn("[Results Auto-Cleanup] Error pruning expired results:", err)
    return {
      ok: false,
      deletedCount: 0,
      cutoffDate: cutoffMatchDate,
    }
  }
}

/** Backwards-compatible alias for legacy callers. */
export const pruneOldResultsAtScrimStartTime = pruneExpiredResults

export async function getRecentResults(
  limit = 150,
  _includeHistorical = false
): Promise<ResultWithScrim[]> {
  try {
    await pruneExpiredResults()
    const { cutoffTimestamp, cutoffMatchDate } = getResultRetentionWindow()

    const notTrashedAndFresh = and(
      eq(results.isTrashed, false),
      sql`${results.deletedAt} IS NULL`,
      gte(results.createdAt, cutoffTimestamp),
      gte(results.matchDate, cutoffMatchDate)
    )

    const rows = await db
      .select({
        result: results,
        scrimTitle: scrims.title,
        scrimTime: scrims.startTime,
        scrimMap: scrims.map,
      })
      .from(results)
      .leftJoin(scrims, eq(results.scrimId, scrims.id))
      .where(notTrashedAndFresh)
      .orderBy(desc(results.matchDate), desc(results.createdAt))
      .limit(limit)

    return rows.map((r) => {
      let title = r.scrimTitle
      let time = r.scrimTime
      let map = r.scrimMap

      if ((!title || !time) && r.result.scrimId) {
        const def = resolveScrimDetails(r.result.scrimId)
        if (def) {
          if (!title) title = def.name
          if (!time) time = def.time
          if (!map) map = def.map
        }
      }

      const normalizedScreenshot = resolveImageUrl(r.result.screenshotUrl, "")
      const normalizedImgs = resolveImageUrls(r.result.imageUrls as string[])

      return {
        ...r.result,
        screenshotUrl: normalizedScreenshot || (normalizedImgs[0] ?? null),
        imageUrls:
          normalizedImgs.length > 0
            ? normalizedImgs
            : normalizedScreenshot
              ? [normalizedScreenshot]
              : [],
        scrimTitle: title,
        scrimTime: time,
        scrimMap: map,
      }
    })
  } catch (err) {
    console.warn("[Queries] Database error in getRecentResults:", err)
    return []
  }
}

export async function getResultsByScrimId(scrimId: string): Promise<ResultWithScrim[]> {
  try {
    await pruneExpiredResults()
    const { cutoffTimestamp, cutoffMatchDate } = getResultRetentionWindow()

    const rows = await db
      .select({
        result: results,
        scrimTitle: scrims.title,
        scrimTime: scrims.startTime,
        scrimMap: scrims.map,
      })
      .from(results)
      .leftJoin(scrims, eq(results.scrimId, scrims.id))
      .where(
        and(
          eq(results.scrimId, scrimId),
          eq(results.isTrashed, false),
          sql`${results.deletedAt} IS NULL`,
          gte(results.createdAt, cutoffTimestamp),
          gte(results.matchDate, cutoffMatchDate)
        )
      )
      .orderBy(desc(results.matchDate), desc(results.createdAt))

    return rows.map((r) => {
      let title = r.scrimTitle
      let time = r.scrimTime
      let map = r.scrimMap

      if ((!title || !time) && r.result.scrimId) {
        const def = resolveScrimDetails(r.result.scrimId)
        if (def) {
          if (!title) title = def.name
          if (!time) time = def.time
          if (!map) map = def.map
        }
      }

      const normalizedScreenshot = resolveImageUrl(r.result.screenshotUrl, "")
      const normalizedImgs = resolveImageUrls(r.result.imageUrls as string[])

      return {
        ...r.result,
        screenshotUrl: normalizedScreenshot || (normalizedImgs[0] ?? null),
        imageUrls:
          normalizedImgs.length > 0
            ? normalizedImgs
            : normalizedScreenshot
              ? [normalizedScreenshot]
              : [],
        scrimTitle: title,
        scrimTime: time,
        scrimMap: map,
      }
    })
  } catch (err) {
    console.warn("[Queries] Database error in getResultsByScrimId:", err)
    return []
  }
}

export type LeaderboardEntry = {
  teamName: string
  wins: number
  totalKills: number
  totalPrizeBdt: number
}

export async function getLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  try {
    await pruneExpiredResults()
    const { cutoffTimestamp, cutoffMatchDate } = getResultRetentionWindow()

    const rows = await db
      .select({
        teamName: results.winningTeam,
        wins: sql<number>`COUNT(*) FILTER (WHERE ${results.placement} = 1)::int`,
        totalKills: sql<number>`COALESCE(SUM(${results.kills}), 0)::int`,
        totalPrizeBdt: sql<number>`COALESCE(SUM(${results.prizeBdt}), 0)::int`,
      })
      .from(results)
      .where(
        and(
          eq(results.isTrashed, false),
          sql`${results.deletedAt} IS NULL`,
          gte(results.createdAt, cutoffTimestamp),
          gte(results.matchDate, cutoffMatchDate)
        )
      )
      .groupBy(results.winningTeam)
      .orderBy(
        sql`COUNT(*) FILTER (WHERE ${results.placement} = 1) DESC`,
        sql`COALESCE(SUM(${results.kills}), 0) DESC`,
      )
      .limit(limit)
    return rows
  } catch (err) {
    console.warn("[Queries] Database error in getLeaderboard:", err)
    return []
  }
}
