import { z } from "zod"
import { isSafeHttpOrRelativeUrl } from "@/lib/url-safety"
import { HEX_COLOR_RE, normalizeHexColor } from "@/lib/background-config"

export const TOP_AD_ACCENTS = ["amber", "blue", "cyan", "violet", "crimson", "emerald"] as const
export type TopAdAccent = (typeof TOP_AD_ACCENTS)[number]

export const TOP_AD_COUNTDOWN_MODES = ["fixed", "daily"] as const
export type TopAdCountdownMode = (typeof TOP_AD_COUNTDOWN_MODES)[number]

export const TIME_24H_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export interface TopAdConfig {
  enabled: boolean
  badge: string
  accent: TopAdAccent
  /** When true (default), the ad surface & highlights dynamically match the site's active background color */
  matchBackground: boolean
  /** Optional custom hex color (#RRGGBB) applied when matchBackground is false */
  customColor: string
  text: string
  highlightText: string
  ctaLabel: string
  ctaUrl: string
  /** "fixed" uses countdownEnd ISO date; "daily" uses recurring dailyCutoffTime / dailyReappearTime */
  countdownMode: TopAdCountdownMode
  countdownEnd: string
  /** Daily cutoff time in HH:MM (24h), e.g. "22:00" (10:00 PM) */
  dailyCutoffTime: string
  /** Daily re-appear / registration start time in HH:MM (24h), e.g. "00:00" (12:00 AM) */
  dailyReappearTime: string
  /** IANA timezone for daily recurring window (defaults to Asia/Dhaka, UTC+6) */
  dailyTimezone: string
  startsAt: string
  endsAt: string
  dismissible: boolean
  version: number
}

export interface TopAdCountdownParts {
  days: string
  hours: string
  minutes: string
  seconds: string
  hasDays: boolean
}

export interface DailyAdWindowState {
  active: boolean
  remainingMs: number
  nextReappearMs: number
}

export const DEFAULT_TOP_AD_CONFIG: TopAdConfig = {
  enabled: false,
  badge: "LIMITED OFFER",
  accent: "amber",
  matchBackground: true,
  customColor: "",
  text: "",
  highlightText: "",
  ctaLabel: "Book Now",
  ctaUrl: "/scrims",
  countdownMode: "fixed",
  countdownEnd: "",
  dailyCutoffTime: "22:00",
  dailyReappearTime: "00:00",
  dailyTimezone: "Asia/Dhaka",
  startsAt: "",
  endsAt: "",
  dismissible: true,
  version: 1,
}

function isValidOptionalIsoDate(val: string): boolean {
  if (!val) return true
  const ms = Date.parse(val)
  return Number.isFinite(ms)
}

function isValidTimezone(tz: string): boolean {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: tz }).format(new Date())
    return true
  } catch {
    return false
  }
}

export function parseTimeToSeconds(hhmm: string, fallbackSec: number): number {
  if (!TIME_24H_RE.test(hhmm)) return fallbackSec
  const [hStr, mStr] = hhmm.split(":")
  return Number(hStr) * 3600 + Number(mStr) * 60
}

function getWallClockSecondsInZone(nowMs: number, timeZone: string): number {
  const safeTz = isValidTimezone(timeZone) ? timeZone : "Asia/Dhaka"
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: safeTz,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(new Date(nowMs))

    const getNum = (type: string) => {
      const raw = parts.find((p) => p.type === type)?.value ?? "0"
      const parsed = Number(raw)
      return Number.isFinite(parsed) ? parsed : 0
    }
    const hour = getNum("hour") % 24
    const minute = getNum("minute")
    const second = getNum("second")
    return hour * 3600 + minute * 60 + second
  } catch {
    // Fallback to Bangladesh Standard Time (UTC+6)
    const bst = new Date(nowMs + 6 * 3600 * 1000)
    return bst.getUTCHours() * 3600 + bst.getUTCMinutes() * 60 + bst.getUTCSeconds()
  }
}

/**
 * Evaluates whether a Daily Recurring Countdown ad is currently inside its active window
 * `[dailyReappearTime, dailyCutoffTime)` in `dailyTimezone`, plus milliseconds remaining
 * until the daily cutoff (or until the next cycle reappears).
 */
export function evaluateDailyAdWindow(
  config: Pick<TopAdConfig, "dailyCutoffTime" | "dailyReappearTime" | "dailyTimezone">,
  nowMs: number
): DailyAdWindowState {
  const reappearSec = parseTimeToSeconds(config.dailyReappearTime || "00:00", 0)
  const cutoffSec = parseTimeToSeconds(config.dailyCutoffTime || "22:00", 22 * 3600)
  const nowSec = getWallClockSecondsInZone(nowMs, config.dailyTimezone || "Asia/Dhaka")
  const subSecondMs = ((nowMs % 1000) + 1000) % 1000

  if (reappearSec === cutoffSec) {
    const diffSec = (cutoffSec - nowSec + 86400) % 86400 || 86400
    return {
      active: true,
      remainingMs: Math.max(1000, diffSec * 1000 - subSecondMs),
      nextReappearMs: 0,
    }
  }

  if (reappearSec < cutoffSec) {
    // Standard same-day window, e.g. 00:00 -> 22:00
    if (nowSec >= reappearSec && nowSec < cutoffSec) {
      const remainingSec = cutoffSec - nowSec
      return {
        active: true,
        remainingMs: Math.max(0, remainingSec * 1000 - subSecondMs),
        nextReappearMs: 0,
      }
    }
    const waitSec =
      nowSec < reappearSec ? reappearSec - nowSec : 86400 - nowSec + reappearSec
    return {
      active: false,
      remainingMs: 0,
      nextReappearMs: Math.max(0, waitSec * 1000 - subSecondMs),
    }
  }

  // Overnight window, e.g. 18:00 -> 02:00
  if (nowSec >= reappearSec || nowSec < cutoffSec) {
    const remainingSec =
      nowSec < cutoffSec ? cutoffSec - nowSec : 86400 - nowSec + cutoffSec
    return {
      active: true,
      remainingMs: Math.max(0, remainingSec * 1000 - subSecondMs),
      nextReappearMs: 0,
    }
  }

  const waitSec = reappearSec - nowSec
  return {
    active: false,
    remainingMs: 0,
    nextReappearMs: Math.max(0, waitSec * 1000 - subSecondMs),
  }
}

export const topAdConfigSchema = z
  .object({
    enabled: z.boolean(),
    badge: z.string().trim().max(32, "Badge must be 32 characters or less").default(""),
    accent: z.enum(TOP_AD_ACCENTS).default("amber"),
    matchBackground: z.boolean().default(true),
    customColor: z
      .string()
      .trim()
      .max(16)
      .default("")
      .transform((v) => (v ? normalizeHexColor(v) : ""))
      .refine((v) => v === "" || HEX_COLOR_RE.test(v), {
        message: "Custom color must be a valid hex code (e.g. #F97316)",
      }),
    text: z.string().trim().max(180, "Announcement text must be 180 characters or less").default(""),
    highlightText: z
      .string()
      .trim()
      .max(60, "Highlighted phrase must be 60 characters or less")
      .default(""),
    ctaLabel: z.string().trim().max(32, "CTA label must be 32 characters or less").default(""),
    ctaUrl: z
      .string()
      .trim()
      .max(500, "Destination URL is too long")
      .default("")
      .refine((v) => v.length === 0 || isSafeHttpOrRelativeUrl(v), {
        message: "Destination link must start with https://, http://, or /",
      }),
    countdownMode: z.enum(TOP_AD_COUNTDOWN_MODES).default("fixed"),
    countdownEnd: z
      .string()
      .trim()
      .max(64)
      .default("")
      .refine(isValidOptionalIsoDate, { message: "Invalid countdown end date/time" }),
    dailyCutoffTime: z
      .string()
      .trim()
      .default("22:00")
      .refine((v) => TIME_24H_RE.test(v), {
        message: "Daily cutoff time must be in HH:MM (24-hour) format.",
      }),
    dailyReappearTime: z
      .string()
      .trim()
      .default("00:00")
      .refine((v) => TIME_24H_RE.test(v), {
        message: "Daily reappear time must be in HH:MM (24-hour) format.",
      }),
    dailyTimezone: z
      .string()
      .trim()
      .max(64)
      .default("Asia/Dhaka")
      .refine(isValidTimezone, {
        message: "Please choose a valid timezone (e.g. Asia/Dhaka).",
      }),
    startsAt: z
      .string()
      .trim()
      .max(64)
      .default("")
      .refine(isValidOptionalIsoDate, { message: "Invalid schedule start date/time" }),
    endsAt: z
      .string()
      .trim()
      .max(64)
      .default("")
      .refine(isValidOptionalIsoDate, { message: "Invalid schedule expiry date/time" }),
    dismissible: z.boolean().default(true),
    version: z.number().int().nonnegative().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.enabled && data.text.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["text"],
        message: "Promo text is required when the Top Ad Showcase is enabled.",
      })
    }
    if (data.startsAt && data.endsAt) {
      const startMs = Date.parse(data.startsAt)
      const endMs = Date.parse(data.endsAt)
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsAt"],
          message: "Expiry time must be after schedule start time.",
        })
      }
    }
  })

/**
 * Parses persisted `top_ad_config` JSON from settings with graceful fallback to the
 * legacy plain-text `announcement` key so existing banners keep displaying seamlessly.
 */
export function parseTopAdConfig(
  rawJson: string | null | undefined,
  legacyAnnouncement?: string | null
): TopAdConfig {
  if (rawJson && rawJson.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawJson)
      const safe = topAdConfigSchema.safeParse({
        ...DEFAULT_TOP_AD_CONFIG,
        ...(parsed && typeof parsed === "object" ? parsed : {}),
        matchBackground:
          parsed && typeof parsed === "object" && typeof parsed.matchBackground === "boolean"
            ? parsed.matchBackground
            : true,
        customColor:
          parsed && typeof parsed === "object" && typeof parsed.customColor === "string"
            ? parsed.customColor
            : "",
        countdownMode:
          parsed && typeof parsed === "object" && parsed.countdownMode === "daily"
            ? "daily"
            : "fixed",
        dailyCutoffTime:
          parsed &&
          typeof parsed === "object" &&
          typeof parsed.dailyCutoffTime === "string" &&
          TIME_24H_RE.test(parsed.dailyCutoffTime)
            ? parsed.dailyCutoffTime
            : DEFAULT_TOP_AD_CONFIG.dailyCutoffTime,
        dailyReappearTime:
          parsed &&
          typeof parsed === "object" &&
          typeof parsed.dailyReappearTime === "string" &&
          TIME_24H_RE.test(parsed.dailyReappearTime)
            ? parsed.dailyReappearTime
            : DEFAULT_TOP_AD_CONFIG.dailyReappearTime,
        dailyTimezone:
          parsed &&
          typeof parsed === "object" &&
          typeof parsed.dailyTimezone === "string" &&
          isValidTimezone(parsed.dailyTimezone)
            ? parsed.dailyTimezone
            : DEFAULT_TOP_AD_CONFIG.dailyTimezone,
        enabled: Boolean(parsed?.enabled) && Boolean(String(parsed?.text || "").trim()),
      })
      if (safe.success) {
        return {
          ...safe.data,
          version: safe.data.version ?? 1,
        }
      }
    } catch {
      // Fall through to legacy announcement fallback
    }
  }

  const legacyText = (legacyAnnouncement || "").trim()
  if (legacyText.length > 0) {
    return {
      ...DEFAULT_TOP_AD_CONFIG,
      enabled: true,
      badge: "NOTICE",
      accent: "blue",
      matchBackground: true,
      customColor: "",
      text: legacyText.slice(0, 180),
      highlightText: "",
      ctaLabel: "",
      ctaUrl: "",
      dismissible: true,
      version: 1,
    }
  }

  return { ...DEFAULT_TOP_AD_CONFIG }
}

/**
 * Returns true if the Top Ad Showcase should currently be displayed at `nowMs`.
 */
export function isTopAdActiveNow(config: TopAdConfig, nowMs: number = Date.now()): boolean {
  if (!config.enabled || !config.text.trim()) return false
  if (config.startsAt) {
    const startMs = Date.parse(config.startsAt)
    if (Number.isFinite(startMs) && nowMs < startMs) return false
  }
  if (config.endsAt) {
    const endMs = Date.parse(config.endsAt)
    if (Number.isFinite(endMs) && nowMs >= endMs) return false
  }
  if (config.countdownMode === "daily") {
    const dailyWindow = evaluateDailyAdWindow(config, nowMs)
    if (!dailyWindow.active || dailyWindow.remainingMs <= 0) return false
  }
  return true
}

/**
 * Splits remaining milliseconds into segmented tabular countdown parts.
 * Returns null once expired.
 */
export function getTopAdCountdownParts(remainingMs: number): TopAdCountdownParts | null {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return null
  const totalSeconds = Math.floor(remainingMs / 1000)
  const daysNum = Math.floor(totalSeconds / 86400)
  const hoursNum = Math.floor((totalSeconds % 86400) / 3600)
  const minutesNum = Math.floor((totalSeconds % 3600) / 60)
  const secondsNum = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return {
    days: pad(daysNum),
    hours: pad(hoursNum),
    minutes: pad(minutesNum),
    seconds: pad(secondsNum),
    hasDays: daysNum > 0,
  }
}

/**
 * Formats remaining milliseconds into a compact tabular countdown string.
 * Returns null once expired.
 */
export function formatTopAdCountdown(remainingMs: number): string | null {
  const parts = getTopAdCountdownParts(remainingMs)
  if (!parts) return null
  if (parts.hasDays) {
    return `${parts.days}d ${parts.hours}:${parts.minutes}:${parts.seconds}`
  }
  return `${parts.hours}:${parts.minutes}:${parts.seconds}`
}
