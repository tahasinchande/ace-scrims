"use client"

import { useActionState, useEffect, useState, useTransition } from "react"
import { saveTopAdConfig, broadcastNotification } from "@/app/actions/admin"
import { TopAdShowcase } from "@/components/site/top-ad-showcase"
import {
  DEFAULT_TOP_AD_CONFIG,
  type TopAdAccent,
  type TopAdConfig,
  type TopAdCountdownMode,
} from "@/lib/top-ad"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  CalendarClock,
  Check,
  Clock,
  Eye,
  Globe,
  Highlighter,
  Link2,
  Loader2,
  Megaphone,
  Palette,
  Power,
  Radio,
  Repeat,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { normalizeHexColor } from "@/lib/background-config"

const initialState = { ok: false, error: null as string | null }

const ACCENT_OPTIONS: Array<{
  id: TopAdAccent
  label: string
  swatch: string
  ring: string
}> = [
  { id: "amber", label: "DeepCharts Amber", swatch: "bg-amber-400", ring: "ring-amber-400/60" },
  { id: "blue", label: "Electric Blue", swatch: "bg-[#1f73ff]", ring: "ring-[#1f73ff]/60" },
  { id: "cyan", label: "Cyber Cyan", swatch: "bg-cyan-400", ring: "ring-cyan-400/60" },
  { id: "violet", label: "Violet", swatch: "bg-[#9B5DE5]", ring: "ring-[#9B5DE5]/60" },
  { id: "crimson", label: "Crimson", swatch: "bg-[#D9536F]", ring: "ring-[#D9536F]/60" },
  { id: "emerald", label: "Emerald", swatch: "bg-emerald-400", ring: "ring-emerald-400/60" },
]

function isoToDateTimeLocal(iso: string): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function dateTimeLocalToIso(localValue: string): string {
  if (!localValue.trim()) return ""
  const d = new Date(localValue)
  if (!Number.isFinite(d.getTime())) return ""
  return d.toISOString()
}

export function AnnouncementManager({
  currentBanner,
  initialTopAd,
}: {
  currentBanner: string
  initialTopAd?: TopAdConfig
}) {
  const baseConfig: TopAdConfig = initialTopAd ?? {
    ...DEFAULT_TOP_AD_CONFIG,
    enabled: Boolean(currentBanner.trim()),
    text: currentBanner,
  }

  const [enabled, setEnabled] = useState(baseConfig.enabled)
  const [badge, setBadge] = useState(baseConfig.badge || "LIMITED OFFER")
  const [accent, setAccent] = useState<TopAdAccent>(baseConfig.accent || "amber")
  const [matchBackground, setMatchBackground] = useState<boolean>(
    baseConfig.matchBackground !== false
  )
  const [customColor, setCustomColor] = useState<string>(baseConfig.customColor || "")
  const [text, setText] = useState(baseConfig.text || "")
  const [highlightText, setHighlightText] = useState(baseConfig.highlightText || "")
  const [ctaLabel, setCtaLabel] = useState(baseConfig.ctaLabel || "")
  const [ctaUrl, setCtaUrl] = useState(baseConfig.ctaUrl || "")
  const [countdownMode, setCountdownMode] = useState<TopAdCountdownMode>(
    baseConfig.countdownMode === "daily" ? "daily" : "fixed"
  )
  const [countdownLocal, setCountdownLocal] = useState(() =>
    isoToDateTimeLocal(baseConfig.countdownEnd)
  )
  const [dailyCutoffTime, setDailyCutoffTime] = useState(baseConfig.dailyCutoffTime || "22:00")
  const [dailyReappearTime, setDailyReappearTime] = useState(
    baseConfig.dailyReappearTime || "00:00"
  )
  const [dailyTimezone, setDailyTimezone] = useState(baseConfig.dailyTimezone || "Asia/Dhaka")
  const [startsLocal, setStartsLocal] = useState(() => isoToDateTimeLocal(baseConfig.startsAt))
  const [endsLocal, setEndsLocal] = useState(() => isoToDateTimeLocal(baseConfig.endsAt))
  const [dismissible, setDismissible] = useState(baseConfig.dismissible ?? true)
  const [version, setVersion] = useState(baseConfig.version || 1)

  const [isPending, startTransition] = useTransition()
  const [state, formAction, broadcastPending] = useActionState(broadcastNotification, initialState)

  useEffect(() => {
    if (state.ok) toast.success("Broadcast sent to all users")
    else if (state.error) toast.error(state.error)
  }, [state])

  const previewConfig: TopAdConfig = {
    enabled,
    badge: badge.trim(),
    accent,
    matchBackground,
    customColor: matchBackground ? "" : normalizeHexColor(customColor),
    text: text.trim() || "UP TO 40% BONUS PRIZE POOL ON TONIGHT'S CHAMPION RUSH",
    highlightText:
      highlightText.trim() || (text.trim() ? "" : "40% BONUS"),
    ctaLabel: ctaLabel.trim() || (ctaUrl.trim() ? "Book Slot" : ""),
    ctaUrl: ctaUrl.trim() || (text.trim() ? "" : "/scrims"),
    countdownMode,
    countdownEnd: dateTimeLocalToIso(countdownLocal),
    dailyCutoffTime,
    dailyReappearTime,
    dailyTimezone,
    startsAt: dateTimeLocalToIso(startsLocal),
    endsAt: dateTimeLocalToIso(endsLocal),
    dismissible,
    version,
  }

  function handleLoadDeepChartsPreset() {
    setEnabled(true)
    setBadge("Special Event")
    setAccent("amber")
    setMatchBackground(true)
    setCustomColor("")
    setText("UP TO 40% BONUS PRIZE POOL ON TONIGHT'S CHAMPION RUSH")
    setHighlightText("40% BONUS")
    setCtaLabel("Book Slot")
    setCtaUrl("/scrims")
    setCountdownMode("daily")
    setDailyCutoffTime("22:00")
    setDailyReappearTime("00:00")
    setDailyTimezone("Asia/Dhaka")
    setCountdownLocal("")
    setDismissible(true)
    toast.success("Loaded daily recurring preset (12:00 AM → 10:00 PM BD) — click Save & Publish!")
  }

  function handleSaveTopAd(overrideEnabled?: boolean) {
    const nextEnabled = overrideEnabled !== undefined ? overrideEnabled : enabled
    startTransition(async () => {
      try {
        const res = await saveTopAdConfig({
          enabled: nextEnabled,
          badge: badge.trim(),
          accent,
          matchBackground,
          customColor: matchBackground ? "" : customColor.trim(),
          text: text.trim(),
          highlightText: highlightText.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          countdownMode,
          countdownEnd: countdownMode === "fixed" ? dateTimeLocalToIso(countdownLocal) : "",
          dailyCutoffTime,
          dailyReappearTime,
          dailyTimezone,
          startsAt: dateTimeLocalToIso(startsLocal),
          endsAt: dateTimeLocalToIso(endsLocal),
          dismissible,
        })
        if (!res.ok) {
          toast.error(res.error || "Failed to save Top Ad showcase")
          return
        }
        setEnabled(nextEnabled)
        if (res.version) setVersion(res.version)
        toast.success(
          nextEnabled
            ? "Top Ad / Announcement Showcase published live!"
            : "Top Ad Showcase turned off."
        )
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to save Top Ad showcase")
      }
    })
  }

  function handleClearAll() {
    setEnabled(false)
    setBadge("LIMITED OFFER")
    setAccent("amber")
    setMatchBackground(true)
    setCustomColor("")
    setText("")
    setHighlightText("")
    setCtaLabel("")
    setCtaUrl("")
    setCountdownMode("fixed")
    setCountdownLocal("")
    setDailyCutoffTime("22:00")
    setDailyReappearTime("00:00")
    setDailyTimezone("Asia/Dhaka")
    setStartsLocal("")
    setEndsLocal("")
    setDismissible(true)
    startTransition(async () => {
      const res = await saveTopAdConfig({
        ...DEFAULT_TOP_AD_CONFIG,
        enabled: false,
        matchBackground: true,
        customColor: "",
        text: "",
        highlightText: "",
        ctaLabel: "",
        ctaUrl: "",
      })
      if (res.ok) {
        toast.success("Top Ad Showcase cleared and hidden")
      } else {
        toast.error(res.error || "Failed to clear Top Ad showcase")
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Ad / Announcement Showcase Builder */}
      <section className="dc-surface flex flex-col gap-5 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-white">
              <Megaphone className="size-4 text-primary" />
              Top Ad &amp; Announcement Showcase
            </h2>
            <p className="text-xs text-muted-foreground">
              Clean DeepCharts-style editorial promo bar rendered above site navigation with metallic event mark, inline highlighted text, stacked tabular countdown columns, understated CTA link, and schedule window.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadDeepChartsPreset}
              className="gap-1.5 rounded-xl border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 hover:text-amber-100"
            >
              <Wand2 className="size-3.5" />
              Load DeepCharts Preset
            </Button>

            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer",
                enabled
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-xs"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.07]"
              )}
            >
              <Power className="size-3.5" />
              <span>{enabled ? "Showcase Active" : "Showcase Off"}</span>
            </button>
          </div>
        </div>

        {/* Live Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Eye className="size-3.5 text-accent" />
              Live Top Banner Preview
            </span>
            <span className={enabled ? "text-emerald-400" : "text-zinc-500"}>
              {enabled ? "Visible to Visitors" : "Hidden (Toggle Active to Publish)"}
            </span>
          </div>
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#050508]/80 p-2.5">
            <TopAdShowcase config={previewConfig} preview />
          </div>
        </div>

        {/* Content, Badge & Inline Highlight */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="top-ad-badge">Center Event Mark</Label>
            <Input
              id="top-ad-badge"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              maxLength={32}
              placeholder="e.g. Special Event, Champion Rush"
            />
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="top-ad-text">Promo / Announcement Text</Label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {text.length}/180
              </span>
            </div>
            <Input
              id="top-ad-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={180}
              placeholder="e.g. Tonight's Champion Rush Scrim — Extra ৳1,000 Bonus Prize Pool ends soon!"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="top-ad-highlight" className="flex items-center gap-1.5">
            <Highlighter className="size-3.5 text-amber-400" />
            Inline Highlighted Phrase (optional — bolded in accent color inside your promo text)
          </Label>
          <Input
            id="top-ad-highlight"
            value={highlightText}
            onChange={(e) => setHighlightText(e.target.value)}
            maxLength={60}
            placeholder="e.g. Extra ৳1,000 Bonus Prize Pool"
          />
        </div>

        {/* Background-Matching Color Toggle & Custom Color Override */}
        <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Palette className="size-4 text-primary" />
                Ad Color Mode
              </Label>
              <p className="text-[11px] text-muted-foreground">
                By default, the ad bar dynamically matches the site&apos;s live background color as it transitions. Turn off to lock a specific custom color.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={matchBackground}
              onClick={() => setMatchBackground((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer",
                matchBackground
                  ? "border-primary/50 bg-primary/15 text-primary shadow-xs"
                  : "border-white/15 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
              )}
            >
              <Sparkles className="size-3.5" />
              <span>{matchBackground ? "Matching Site Background (Auto)" : "Custom Color Override"}</span>
            </button>
          </div>

          {!matchBackground && (
            <div className="flex flex-col gap-3 border-t border-white/[0.07] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = !customColor && accent === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCustomColor("")
                        setAccent(opt.id)
                      }}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer",
                        selected
                          ? cn("border-white/30 bg-white/[0.1] text-white ring-2", opt.ring)
                          : "border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07] hover:text-white"
                      )}
                    >
                      <span className={cn("size-2.5 rounded-full", opt.swatch)} />
                      <span>{opt.label}</span>
                      {selected && <Check className="size-3 text-white" />}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Label htmlFor="top-ad-custom-color" className="text-xs text-slate-300 shrink-0">
                  Or pick an exact custom hex color:
                </Label>
                <div className="flex items-center gap-2">
                  <input
                    id="top-ad-custom-color-picker"
                    type="color"
                    value={normalizeHexColor(customColor) || "#F97316"}
                    onChange={(e) => setCustomColor(e.target.value.toUpperCase())}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-white/15 bg-transparent p-0.5"
                    aria-label="Pick custom ad color"
                  />
                  <Input
                    id="top-ad-custom-color"
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    maxLength={7}
                    placeholder="#F97316"
                    className="w-28 font-mono text-xs uppercase"
                  />
                  {customColor && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCustomColor("")}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Use Preset
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Destination CTA Link */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="top-ad-cta-label">CTA Button Label (optional)</Label>
            <Input
              id="top-ad-cta-label"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              maxLength={32}
              placeholder="e.g. Book Slot, Claim Offer, Watch Now"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="top-ad-cta-url" className="flex items-center gap-1.5">
              <Link2 className="size-3.5 text-accent" />
              Destination Link (https:// or /path)
            </Label>
            <Input
              id="top-ad-cta-url"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              maxLength={500}
              placeholder="e.g. /scrims or https://discord.gg/..."
            />
          </div>
        </div>

        {/* Countdown Mode & Schedule Window */}
        <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Repeat className="size-4 text-accent" />
                Countdown Mode
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Use Fixed Date for one-time promos, or Daily Countdown Mode to count down to a daily
                cutoff (e.g. 10:00 PM BD), auto-hide at 00:00:00, and reappear automatically at the
                next daily registration reset.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setCountdownMode("fixed")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer",
                  countdownMode === "fixed"
                    ? "bg-primary text-primary-foreground"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Fixed Date &amp; Time
              </button>
              <button
                type="button"
                onClick={() => setCountdownMode("daily")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer",
                  countdownMode === "daily"
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Daily Countdown Mode
              </button>
            </div>
          </div>

          {countdownMode === "daily" ? (
            <div className="space-y-3 border-t border-white/[0.07] pt-3">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="top-ad-daily-reappear" className="flex items-center gap-1.5">
                    <Clock className="size-3.5 text-emerald-400" />
                    Daily Re-appear / Reg Start
                  </Label>
                  <Input
                    id="top-ad-daily-reappear"
                    type="time"
                    value={dailyReappearTime}
                    onChange={(e) => setDailyReappearTime(e.target.value || "00:00")}
                  />
                  <span className="text-[11px] text-muted-foreground">
                    Ad automatically reappears at this time each cycle (00:00 = 12:00 AM daily scrim
                    reset).
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="top-ad-daily-cutoff" className="flex items-center gap-1.5">
                    <Clock className="size-3.5 text-amber-400" />
                    Daily Cutoff / Auto-Hide Time
                  </Label>
                  <Input
                    id="top-ad-daily-cutoff"
                    type="time"
                    value={dailyCutoffTime}
                    onChange={(e) => setDailyCutoffTime(e.target.value || "22:00")}
                  />
                  <span className="text-[11px] text-muted-foreground">
                    Countdown hits 00:00:00 and hides the ad automatically at this time (22:00 = 10:00
                    PM).
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="top-ad-daily-tz" className="flex items-center gap-1.5">
                    <Globe className="size-3.5 text-sky-400" />
                    Timezone
                  </Label>
                  <select
                    id="top-ad-daily-tz"
                    value={dailyTimezone}
                    onChange={(e) => setDailyTimezone(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground"
                  >
                    <option value="Asia/Dhaka">Asia/Dhaka (Bangladesh, UTC+6)</option>
                    <option value="UTC">UTC (Coordinated Universal Time)</option>
                    <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+5:30)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST, UTC+4)</option>
                    <option value="America/New_York">America/New_York (ET)</option>
                  </select>
                  <span className="text-[11px] text-muted-foreground">
                    Synced cleanly on client without hydration glitches.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDailyReappearTime("00:00")
                    setDailyCutoffTime("22:00")
                    setDailyTimezone("Asia/Dhaka")
                    toast.success("Synced to Daily Scrim Cycle: 12:00 AM → 10:00 PM BD")
                  }}
                  className="text-xs"
                >
                  Sync Daily Scrim Cycle (12:00 AM → 10:00 PM BD)
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3 border-t border-white/[0.07] pt-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="top-ad-countdown" className="flex items-center gap-1.5">
                  <Clock className="size-3.5 text-accent" />
                  Countdown Target (optional)
                </Label>
                <Input
                  id="top-ad-countdown"
                  type="datetime-local"
                  value={countdownLocal}
                  onChange={(e) => setCountdownLocal(e.target.value)}
                />
                <span className="text-[11px] text-muted-foreground">
                  Displays clean 4-part tabular countdown (days : hours : minutes : seconds).
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="top-ad-starts" className="flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-primary" />
                  Schedule Start (optional)
                </Label>
                <Input
                  id="top-ad-starts"
                  type="datetime-local"
                  value={startsLocal}
                  onChange={(e) => setStartsLocal(e.target.value)}
                />
                <span className="text-[11px] text-muted-foreground">
                  Leave blank to show immediately once enabled.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="top-ad-ends" className="flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-[#D9536F]" />
                  Auto-Expiry Time (optional)
                </Label>
                <Input
                  id="top-ad-ends"
                  type="datetime-local"
                  value={endsLocal}
                  onChange={(e) => setEndsLocal(e.target.value)}
                />
                <span className="text-[11px] text-muted-foreground">
                  Automatically hides the banner after expiry.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Dismiss Toggle & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dismissible}
              onChange={(e) => setDismissible(e.target.checked)}
              className="size-4 rounded border-white/20 bg-black/40 accent-primary cursor-pointer"
            />
            Allow visitors to dismiss this banner (reappears automatically on page reload or re-entry)
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              onClick={() => handleSaveTopAd()}
              disabled={isPending}
              className="font-display font-bold uppercase tracking-wide"
            >
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {enabled ? "Save & Publish Showcase" : "Save Draft (Off)"}
            </Button>

            {enabled && (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSaveTopAd(false)}
                disabled={isPending}
              >
                Turn Off
              </Button>
            )}

            {(text || badge || highlightText || ctaUrl || countdownLocal) && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleClearAll}
                disabled={isPending}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                Clear
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Broadcast Notification Form */}
      <section className="dc-surface flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide">
          <Radio className="size-4 text-chart-3" />
          Broadcast Notification
        </h2>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="broadcast-title">Title</Label>
            <Input id="broadcast-title" name="title" required minLength={3} maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="broadcast-body">Message (optional)</Label>
            <Textarea id="broadcast-body" name="body" rows={3} maxLength={500} />
          </div>
          <div>
            <Button
              type="submit"
              disabled={broadcastPending}
              className="font-display font-bold uppercase"
            >
              {broadcastPending && <Loader2 className="size-4 animate-spin" />}
              Send to All Users
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
