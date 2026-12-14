"use client"

import { useState, useTransition } from "react"
import { saveAllSiteSettings } from "@/app/actions/admin"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Coffee, X, Plus, Trash2, Layers } from "lucide-react"
import { toast } from "sonner"
import { useLanguage } from "@/lib/language"
import {
  buildExpectedChampionRushExtraRoomNames,
  clampRoomMultiplier,
  MAX_ROOM_MULTIPLIER,
  MIN_ROOM_MULTIPLIER,
  type ChampionRushRoomWhatsappMap,
} from "@/lib/room-multiplier"

function ClearableUrlField({
  id,
  value,
  onChange,
  placeholder,
  type = "url",
  className,
}: {
  id: string
  value: string
  onChange: (next: string) => void
  placeholder: string
  type?: string
  className?: string
}) {
  return (
    <div className="relative flex items-center">
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={value ? `pr-9 ${className || ""}` : className}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          title="Remove this link"
          aria-label="Clear link"
          className="absolute right-2 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-rose-500/15 hover:text-rose-400 transition-colors cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function SiteSettingsForm({
  discordUrl,
  facebookUrl,
  youtubeUrl = "",
  tiktokUrl = "",
  whatsappChannelUrl = "",
  telegramUrl = "",
  instagramUrl = "",
  supportWhatsapp = "",
  championRushWhatsappUrl = "",
  championRush3pmWhatsappUrl = "",
  championRushRoomWhatsappLinks = {},
  supportKoriUrl = "",
  showRoom2,
  roomMultiplier,
  maintenanceMode,
  staffPortalPath,
  fridayScrimsOverride = "auto",
  logoUrl = "/images/brand/rushx-symbol.png",
  showcaseTimeWindow = "",
  showcaseFormatLabel = "",
  showcasePayoutSla = "",
  showcaseHighlightNote = "",
}: {
  discordUrl: string
  facebookUrl: string
  youtubeUrl?: string
  tiktokUrl?: string
  whatsappChannelUrl?: string
  telegramUrl?: string
  instagramUrl?: string
  supportWhatsapp?: string
  championRushWhatsappUrl?: string
  championRush3pmWhatsappUrl?: string
  championRushRoomWhatsappLinks?: ChampionRushRoomWhatsappMap
  supportKoriUrl?: string
  showRoom2: boolean
  roomMultiplier?: number
  maintenanceMode: boolean
  staffPortalPath: string
  fridayScrimsOverride?: string
  logoUrl?: string
  showcaseTimeWindow?: string
  showcaseFormatLabel?: string
  showcasePayoutSla?: string
  showcaseHighlightNote?: string
}) {
  const { lang, t } = useLanguage()
  const [discord, setDiscord] = useState(discordUrl ?? "")
  const [facebook, setFacebook] = useState(facebookUrl ?? "")
  const [youtube, setYoutube] = useState(youtubeUrl ?? "")
  const [tiktok, setTiktok] = useState(tiktokUrl ?? "")
  const [whatsappChannel, setWhatsappChannel] = useState(whatsappChannelUrl ?? "")
  const [telegram, setTelegram] = useState(telegramUrl ?? "")
  const [instagram, setInstagram] = useState(instagramUrl ?? "")
  const [supportWa, setSupportWa] = useState(supportWhatsapp ?? "")
  const [championWhatsapp, setChampionWhatsapp] = useState(championRushWhatsappUrl ?? "")
  const [champion3pmWhatsapp, setChampion3pmWhatsapp] = useState(championRush3pmWhatsappUrl ?? "")
  const [extraRoomLinks, setExtraRoomLinks] = useState<ChampionRushRoomWhatsappMap>(
    championRushRoomWhatsappLinks ?? {}
  )
  const [newRoomName, setNewRoomName] = useState("")
  const [newRoomUrl, setNewRoomUrl] = useState("")
  const [supportKori, setSupportKori] = useState(supportKoriUrl ?? "")
  const [multiplier, setMultiplier] = useState<number>(
    clampRoomMultiplier(roomMultiplier ?? (showRoom2 ? 2 : 1))
  )
  const [maintEnabled, setMaintEnabled] = useState(maintenanceMode)
  const [staffPath, setStaffPath] = useState(staffPortalPath)
  const [fridayMode, setFridayMode] = useState(fridayScrimsOverride)
  const [siteLogo, setSiteLogo] = useState(logoUrl || "/images/brand/rushx-symbol.png")
  const [scTimeWindow, setScTimeWindow] = useState(showcaseTimeWindow)
  const [scFormatLabel, setScFormatLabel] = useState(showcaseFormatLabel)
  const [scPayoutSla, setScPayoutSla] = useState(showcasePayoutSla)
  const [scHighlightNote, setScHighlightNote] = useState(showcaseHighlightNote)
  const [isPending, startTransition] = useTransition()

  const expectedExtraRooms = buildExpectedChampionRushExtraRoomNames(multiplier)
  const expectedLowerSet = new Set(expectedExtraRooms.map((n) => n.toLowerCase()))
  const customExtraEntries = Object.entries(extraRoomLinks).filter(
    ([roomName]) => !expectedLowerSet.has(roomName.trim().toLowerCase())
  )

  function setExtraRoomLink(roomName: string, url: string) {
    setExtraRoomLinks((prev) => {
      const next = { ...prev }
      if (url.trim().length === 0) {
        delete next[roomName]
      } else {
        next[roomName] = url
      }
      return next
    })
  }

  function handleAddCustomRoomLink() {
    const cleanName = newRoomName.trim()
    const cleanUrl = newRoomUrl.trim()
    if (!cleanName) {
      toast.error("Enter a Champion Rush room name (e.g. 10 PM Champion Rush ROOM 3).")
      return
    }
    if (!cleanUrl) {
      toast.error("Enter a WhatsApp Channel URL for this room.")
      return
    }
    setExtraRoomLinks((prev) => ({ ...prev, [cleanName]: cleanUrl }))
    setNewRoomName("")
    setNewRoomUrl("")
    toast.success(`Added WhatsApp channel link for "${cleanName}". Click Save Settings to publish.`)
  }

  function save() {
    startTransition(async () => {
      try {
        const cleanedExtraLinks: ChampionRushRoomWhatsappMap = {}
        for (const [k, v] of Object.entries(extraRoomLinks)) {
          const cleanKey = k.trim()
          const cleanVal = (v || "").trim()
          if (cleanKey && cleanVal) {
            cleanedExtraLinks[cleanKey] = cleanVal
          }
        }
        const safeMult = clampRoomMultiplier(multiplier)
        const res = await saveAllSiteSettings({
          discord_url: discord.trim(),
          facebook_url: facebook.trim(),
          youtube_url: youtube.trim(),
          tiktok_url: tiktok.trim(),
          whatsapp_channel_url: whatsappChannel.trim(),
          telegram_url: telegram.trim(),
          instagram_url: instagram.trim(),
          support_whatsapp: supportWa.trim(),
          champion_rush_whatsapp_url: championWhatsapp.trim(),
          champion_rush_3pm_whatsapp_url: champion3pmWhatsapp.trim(),
          champion_rush_room_whatsapp_links: JSON.stringify(cleanedExtraLinks),
          support_kori_url: supportKori.trim(),
          room_multiplier: String(safeMult),
          show_room2: safeMult >= 2 ? "true" : "false",
          maintenance_mode: maintEnabled ? "true" : "false",
          staff_portal_path: staffPath.trim() || "/staff-login",
          friday_scrims_override: fridayMode,
          site_logo_url: siteLogo.trim() || "/images/brand/rushx-symbol.png",
          showcase_time_window: scTimeWindow.trim(),
          showcase_format_label: scFormatLabel.trim(),
          showcase_payout_sla: scPayoutSla.trim(),
          showcase_highlight_note: scHighlightNote.trim(),
        })

        if (res.ok) {
          toast.success(lang === "bn" ? "সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে!" : "Settings saved successfully!")
        } else {
          toast.error(res.error || "Failed to save settings")
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to save settings")
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wide">
          {t("settings_title", "Site Settings")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("settings_sub")}
        </p>
      </header>
      <div className="dc-surface rushx-box-splash flex max-w-2xl flex-col gap-6 rounded-2xl p-4 sm:p-6">
      {/* Brand & Admin Profile Logo */}
      <div className="flex flex-col gap-3 pb-4 border-b border-white/[0.08]">
        <h3 className="font-display text-base font-bold uppercase tracking-wide text-foreground">
          {lang === "bn" ? "ব্র্যান্ড লোগো ও হেডার আইকন" : "Brand Logo & Header Avatar"}
        </h3>
        <p className="text-xs text-muted-foreground">
          Sets the brand logo rendered across the public header, live chat support, and admin navigation.
        </p>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#050914] p-2 shadow-inner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteLogo || "/images/brand/rushx-symbol.png"}
              alt="Brand Preview"
              className="h-full w-full object-contain"
              onError={(e) => {
                ;(e.currentTarget as HTMLImageElement).src = "/images/brand/rushx-symbol.png"
              }}
            />
          </div>
          <div className="w-full flex-1 flex flex-col gap-1.5">
            <Label htmlFor="site-logo-url" className="text-xs font-semibold">
              Logo / Icon Image URL
            </Label>
            <Input
              id="site-logo-url"
              value={siteLogo}
              onChange={(e) => setSiteLogo(e.target.value)}
              placeholder="/images/brand/rushx-symbol.png or https://..."
              className="text-xs font-mono"
            />
            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => setSiteLogo("/images/brand/rushx-symbol.png")}
                className="text-[11px] text-primary hover:underline"
              >
                Use RushX Symbol (/images/brand/rushx-symbol.png)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Public Showcase & Schedule Copy */}
      <div className="flex flex-col gap-3 pb-4 border-b border-white/[0.08]">
        <h3 className="font-display text-base font-bold uppercase tracking-wide text-foreground">
          {lang === "bn" ? "পাবলিক শোকেস ও শিডিউল তথ্য (ডায়নামিক)" : "Public Showcase & Schedule Info (Dynamic)"}
        </h3>
        <p className="text-xs text-muted-foreground">
          Controls public info shown on Sign In, Sign Up, Homepage, and Tutorial pages. Leave blank to automatically calculate live numbers directly from your active scrims.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="showcase-time-window">Schedule Time Window Override</Label>
            <Input
              id="showcase-time-window"
              value={scTimeWindow}
              onChange={(e) => setScTimeWindow(e.target.value)}
              placeholder="Auto-detected from active scrims"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="showcase-payout-sla">Prize Payout Turnaround</Label>
            <Input
              id="showcase-payout-sla"
              value={scPayoutSla}
              onChange={(e) => setScPayoutSla(e.target.value)}
              placeholder="e.g. Fast verified prize payouts"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="showcase-format-label">Lobby Format Summary</Label>
            <Input
              id="showcase-format-label"
              value={scFormatLabel}
              onChange={(e) => setScFormatLabel(e.target.value)}
              placeholder="e.g. Competitive squad lobbies across official Free Fire maps"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="showcase-highlight-note">Custom Top Highlight Line (Sign In / Sign Up)</Label>
            <Input
              id="showcase-highlight-note"
              value={scHighlightNote}
              onChange={(e) => setScHighlightNote(e.target.value)}
              placeholder="Leave blank to show live active lobby count automatically"
            />
          </div>
        </div>
      </div>

      {/* Social Links & Channels */}
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="font-display text-base font-bold uppercase tracking-wide text-foreground">
            Social Links &amp; Channels
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Click the clear (×) button or leave any field blank and save to hide that social link from visitors across the site.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="discord-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#5865F2]" />
              Discord Invite URL
            </Label>
            <ClearableUrlField
              id="discord-url"
              value={discord}
              onChange={setDiscord}
              placeholder="Leave blank to hide Discord"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="facebook-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#1877F2]" />
              Facebook Page / Group URL
            </Label>
            <ClearableUrlField
              id="facebook-url"
              value={facebook}
              onChange={setFacebook}
              placeholder="Leave blank to hide Facebook"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tiktok-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#EE1D52]" />
              TikTok Profile URL
            </Label>
            <ClearableUrlField
              id="tiktok-url"
              value={tiktok}
              onChange={setTiktok}
              placeholder="Leave blank to hide TikTok"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="whatsapp-channel-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#25D366]" />
              Main WhatsApp Channel URL
            </Label>
            <ClearableUrlField
              id="whatsapp-channel-url"
              value={whatsappChannel}
              onChange={setWhatsappChannel}
              placeholder="Leave blank to hide WhatsApp Channel"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="youtube-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#FF0000]" />
              YouTube Channel URL
            </Label>
            <ClearableUrlField
              id="youtube-url"
              value={youtube}
              onChange={setYoutube}
              placeholder="Leave blank to hide YouTube"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="telegram-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#229ED9]" />
              Telegram Channel / Group URL
            </Label>
            <ClearableUrlField
              id="telegram-url"
              value={telegram}
              onChange={setTelegram}
              placeholder="Leave blank to hide Telegram"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="instagram-url" className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#E4405F]" />
              Instagram Profile URL
            </Label>
            <ClearableUrlField
              id="instagram-url"
              value={instagram}
              onChange={setInstagram}
              placeholder="Leave blank to hide Instagram"
            />
          </div>
        </div>
      </div>

      {/* SupportKori Integration */}
      <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-4">
        <div className="flex items-center gap-2">
          <Coffee className="size-4 text-amber-400" />
          <h3 className="font-display text-base font-bold uppercase tracking-wide text-foreground">
            SupportKori Tab Integration (Buy Me A Coffee)
          </h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Customizable link for the SupportKori tab displayed on the downside of the website. Leave blank to hide the SupportKori banner completely.
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="support-kori-url">SupportKori Custom Page Link</Label>
          <ClearableUrlField
            id="support-kori-url"
            value={supportKori}
            onChange={setSupportKori}
            placeholder="Leave blank to hide SupportKori banner"
            className="border-amber-500/30 focus-visible:ring-amber-500"
          />
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-white/[0.08] pt-4">
        <h3 className="font-display text-base font-bold uppercase tracking-wide text-foreground">
          Support &amp; Contact Info
        </h3>

        <div className="flex flex-col gap-1.5 max-w-sm">
          <Label htmlFor="support-whatsapp">Official Support WhatsApp</Label>
          <ClearableUrlField
            id="support-whatsapp"
            type="text"
            value={supportWa}
            onChange={setSupportWa}
            placeholder="Leave blank to hide WhatsApp support links"
          />
        </div>
      </div>

      {/* 10 PM Champion Rush WhatsApp Channel Link */}
      <div className="flex flex-col gap-2 border-t border-white/[0.08] pt-4">
        <Label htmlFor="champion-whatsapp-url" className="font-display uppercase text-sm font-bold text-emerald-400 flex items-center gap-2">
          10 PM Champion Rush WhatsApp Channel Link
        </Label>
        <ClearableUrlField
          id="champion-whatsapp-url"
          value={championWhatsapp}
          onChange={setChampionWhatsapp}
          placeholder="https://whatsapp.com/channel/..."
          className="border-emerald-500/30 focus-visible:ring-emerald-500"
        />
        <p className="text-xs text-muted-foreground">
          Displayed to registered squads on their Dashboard for the 10 PM Champion Rush 8-match lobby.
        </p>
      </div>

      {/* 3 PM Champion Rush WhatsApp Channel Link */}
      <div className="flex flex-col gap-2 border-t border-white/[0.08] pt-4">
        <Label htmlFor="champion-3pm-whatsapp-url" className="font-display uppercase text-sm font-bold text-emerald-400 flex items-center gap-2">
          3 PM Champion Rush WhatsApp Channel Link
        </Label>
        <ClearableUrlField
          id="champion-3pm-whatsapp-url"
          value={champion3pmWhatsapp}
          onChange={setChampion3pmWhatsapp}
          placeholder="https://whatsapp.com/channel/..."
          className="border-emerald-500/30 focus-visible:ring-emerald-500"
        />
        <p className="text-xs text-muted-foreground">
          Displayed to registered squads on their Dashboard for the Friday 3 PM Champion Rush 8-match lobby.
        </p>
      </div>

      {/* Dynamic Extra Champion Rush Room WhatsApp Channel Links (Room Multiplier 2..N & Custom Rooms) */}
      <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-emerald-400" />
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-emerald-400">
              Extra Champion Rush Room WhatsApp Links (Room Multiplier)
            </h3>
          </div>
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
            Active Multiplier: {multiplier}x
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Automatically adds a dedicated WhatsApp Channel URL field for every extra Champion Rush room created by the Room Multiplier (Room 2, Room 3, etc.). Leave any extra room blank to fall back to the default 3 PM or 10 PM Champion Rush channel above.
        </p>

        {expectedExtraRooms.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {expectedExtraRooms.map((roomName) => {
              const existingKey =
                Object.keys(extraRoomLinks).find(
                  (k) => k.trim().toLowerCase() === roomName.toLowerCase()
                ) ?? roomName
              const val = extraRoomLinks[existingKey] ?? ""
              return (
                <div
                  key={roomName}
                  className="flex flex-col gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3"
                >
                  <Label
                    htmlFor={`cr-extra-${roomName}`}
                    className="text-xs font-bold uppercase tracking-wide text-emerald-300"
                  >
                    {roomName} — WhatsApp Channel Link
                  </Label>
                  <ClearableUrlField
                    id={`cr-extra-${roomName}`}
                    value={val}
                    onChange={(next) => {
                      setExtraRoomLinks((prev) => {
                        const updated = { ...prev }
                        if (existingKey !== roomName) delete updated[existingKey]
                        if (next.trim().length === 0) {
                          delete updated[roomName]
                        } else {
                          updated[roomName] = next
                        }
                        return updated
                      })
                    }}
                    placeholder={`https://whatsapp.com/channel/... (defaults to primary ${roomName.startsWith("3 PM") ? "3 PM" : "10 PM"} link)`}
                    className="border-emerald-500/30 focus-visible:ring-emerald-500"
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-3.5 py-3 text-xs text-muted-foreground">
            Room Multiplier is currently set to <strong className="text-foreground">1x</strong>. Increase the Room Multiplier below (or on Admin → Scrims) to automatically generate Room 2, Room 3, etc. WhatsApp link fields here, or add a custom room mapping below.
          </div>
        )}

        {/* Any extra custom-named rooms */}
        {customExtraEntries.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Custom Champion Rush Room Links
            </p>
            {customExtraEntries.map(([roomName, roomUrl]) => (
              <div
                key={roomName}
                className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">{roomName}</span>
                  <button
                    type="button"
                    onClick={() => setExtraRoomLink(roomName, "")}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="size-3" /> Remove
                  </button>
                </div>
                <ClearableUrlField
                  id={`cr-custom-${roomName}`}
                  value={roomUrl}
                  onChange={(next) => setExtraRoomLink(roomName, next)}
                  placeholder="https://whatsapp.com/channel/..."
                  className="border-emerald-500/30 focus-visible:ring-emerald-500"
                />
              </div>
            ))}
          </div>
        )}

        {/* Add Custom Room Link */}
        <div className="rounded-xl border border-white/10 bg-[#050914]/50 p-3 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Add Custom Champion Rush Room Link
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
            <Input
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="Room name (e.g. 10 PM Champion Rush ROOM 4)"
              className="text-xs"
            />
            <Input
              type="url"
              value={newRoomUrl}
              onChange={(e) => setNewRoomUrl(e.target.value)}
              placeholder="https://whatsapp.com/channel/..."
              className="text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCustomRoomLink}
              className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15"
            >
              <Plus className="mr-1 size-3.5" /> Add
            </Button>
          </div>
        </div>
      </div>

      {/* Staff Portal Configuration */}
      <div className="flex flex-col gap-2 border-t border-white/[0.08] pt-4">
        <Label htmlFor="staff-portal-path" className="font-display uppercase text-sm font-bold">
          Configurable Staff Portal Entry Path
        </Label>
        <Input
          id="staff-portal-path"
          value={staffPath}
          onChange={(e) => setStaffPath(e.target.value)}
          placeholder="/staff-login"
        />
        <p className="text-xs text-muted-foreground">
          Restricted path for Admin/Moderator authentication. Not advertised on any public navigation.
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-4">
        <Label className="font-display uppercase text-sm font-bold">Lobby &amp; Visibility Toggles</Label>

        {/* Friday Scrims Schedule Override */}
        <div className="dc-metric-cell flex flex-col gap-2 rounded-xl border-primary/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-sm text-foreground">Friday Scrims Schedule Mode</span>
            <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-bold uppercase text-primary">
              {fridayMode === "auto" ? "Auto (Bangladesh Friday)" : fridayMode === "force_on" ? "Forced ON" : "Forced OFF"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Friday Special Blast (3 matches) &amp; 10 PM Champion Rush automatically activate on Fridays, or you can force turn them ON/OFF at any time.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            <button
              type="button"
              onClick={() => setFridayMode("auto")}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                fridayMode === "auto"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-white/10 bg-[#050914]/60 hover:bg-white/[0.06]"
              }`}
            >
              Automatic (Friday BD)
            </button>
            <button
              type="button"
              onClick={() => setFridayMode("force_on")}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                fridayMode === "force_on"
                  ? "border-emerald-500 bg-emerald-600 text-white"
                  : "border-white/10 bg-[#050914]/60 hover:bg-white/[0.06]"
              }`}
            >
              Force Turn ON
            </button>
            <button
              type="button"
              onClick={() => setFridayMode("force_off")}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                fridayMode === "force_off"
                  ? "border-destructive bg-destructive text-destructive-foreground"
                  : "border-white/10 bg-[#050914]/60 hover:bg-white/[0.06]"
              }`}
            >
              Force Turn OFF
            </button>
          </div>
        </div>

        <div className="dc-metric-cell flex flex-col gap-3 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-sm">Room Multiplier (Public Active Room Copies)</span>
              <span className="text-xs text-muted-foreground">
                Controls how many room tiers (1x–10x) run simultaneously across Daily &amp; Friday Scrims. Selecting 2x or higher automatically reveals dedicated Champion Rush WhatsApp link inputs above.
              </span>
            </div>
            <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-bold uppercase text-primary">
              {multiplier} {multiplier === 1 ? "Room" : "Rooms"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: MAX_ROOM_MULTIPLIER - MIN_ROOM_MULTIPLIER + 1 }, (_, i) => i + MIN_ROOM_MULTIPLIER).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMultiplier(n)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  multiplier === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-white/10 bg-[#050914]/60 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                }`}
              >
                {n}x
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 cursor-pointer">
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-sm text-destructive">Maintenance Mode</span>
            <span className="text-xs text-muted-foreground">
              When enabled, public site visitors see the maintenance page. Admin panel remains accessible.
            </span>
          </div>
          <input
            type="checkbox"
            checked={maintEnabled}
            onChange={(e) => setMaintEnabled(e.target.checked)}
            className="size-5 shrink-0 rounded border-input bg-background accent-destructive"
          />
        </label>
      </div>

      <div>
        <Button onClick={save} disabled={isPending} className="glow-primary font-display font-bold uppercase w-full sm:w-auto">
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {t("settings_save", "Save Settings")}
        </Button>
      </div>
    </div>
    </div>
  )
}
