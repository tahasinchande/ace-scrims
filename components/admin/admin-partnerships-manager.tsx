"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Handshake,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  Loader2,
  Eye,
  EyeOff,
  ExternalLink,
  X,
  SlidersHorizontal,
  Save,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Phone,
  Mail,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PartnershipTicker } from "@/components/site/partnership-ticker"
import { uploadMediaFile } from "@/lib/client-upload"
import {
  createPartnershipItemAction,
  updatePartnershipItemAction,
  togglePartnershipItemAction,
  reorderPartnershipItemAction,
  deletePartnershipItemAction,
  updatePartnershipMarqueeSettingsAction,
  reviewPartnershipApplicationAction,
} from "@/app/actions/partnerships"
import type { PartnershipApplication, PartnershipItem } from "@/lib/db/schema"
import type { PartnershipMarqueeSettings } from "@/lib/queries/partnerships"
import { VERIFIED_PARTNER_LOGOS, resolveVerifiedPartnerLogo } from "@/lib/partner-logos"
import { resolveImageUrl } from "@/lib/image-url"

export type AdminPartnershipApplicationRow = PartnershipApplication & {
  applicantName: string
  applicantEmail: string
}

const AD_TIER_LABELS: Record<string, string> = {
  marquee_partner: "Official Marquee Partner",
  paid_ad: "Paid Ad Placement",
  sponsored_event: "Sponsored Scrim / Event",
}

const EMPTY_FORM = {
  partnerName: "",
  headline: "",
  tagline: "",
  badgeText: "OFFICIAL PARTNER",
  logoUrl: "",
  linkUrl: "",
  isActive: true,
}

export function AdminPartnershipsManager({
  initialItems,
  initialMarqueeSettings,
  initialApplications = [],
}: {
  initialItems: PartnershipItem[]
  initialMarqueeSettings: PartnershipMarqueeSettings
  initialApplications?: AdminPartnershipApplicationRow[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [savingMarquee, startSaveMarquee] = useTransition()
  const [uploading, setUploading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [marqueeConfig, setMarqueeConfig] = useState<PartnershipMarqueeSettings>(
    initialMarqueeSettings
  )
  const [appFilter, setAppFilter] = useState<"all" | "pending" | "approved" | "rejected">("all")
  const [reviewingAppId, setReviewingAppId] = useState<string | null>(null)
  const [appCustomCodes, setAppCustomCodes] = useState<Record<string, string>>({})
  const [appAdminNotes, setAppAdminNotes] = useState<Record<string, string>>({})
  const [appPublishToMarquee, setAppPublishToMarquee] = useState<Record<string, boolean>>({})

  const activePreviewItems = initialItems.filter((item) => item.isActive)
  const pendingAppsCount = initialApplications.filter((a) => a.status === "pending").length
  const filteredApplications = initialApplications.filter((a) =>
    appFilter === "all" ? true : a.status === appFilter
  )

  async function handleReviewApplication(
    app: AdminPartnershipApplicationRow,
    decision: "approve" | "reject"
  ) {
    setReviewingAppId(app.id)
    try {
      const customCode = (
        appCustomCodes[app.id] ??
        app.referralCode ??
        app.requestedReferralCode ??
        ""
      ).trim()
      const adminNote = (appAdminNotes[app.id] ?? app.adminNote ?? "").trim()
      const publishToMarquee = appPublishToMarquee[app.id] ?? true

      const res = await reviewPartnershipApplicationAction({
        applicationId: app.id,
        decision,
        customCode: decision === "approve" ? customCode || undefined : undefined,
        publishToMarquee: decision === "approve" ? publishToMarquee : false,
        adminNote: adminNote || undefined,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      if (decision === "approve") {
        toast.success(
          `Approved "${app.brandName}"! Partner code: ${res.referralCode}${publishToMarquee ? " (published to marquee)" : ""}`
        )
      } else {
        toast.success(`Application for "${app.brandName}" marked as rejected.`)
      }
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process application.")
    } finally {
      setReviewingAppId(null)
    }
  }

  function startEdit(item: PartnershipItem) {
    setEditingId(item.id)
    setForm({
      partnerName: item.partnerName,
      headline: item.headline,
      tagline: item.tagline ?? "",
      badgeText: item.badgeText ?? "",
      logoUrl: item.logoUrl ?? "",
      linkUrl: item.linkUrl ?? "",
      isActive: item.isActive,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  function handleSaveMarqueeSettings(e: React.FormEvent) {
    e.preventDefault()
    startSaveMarquee(async () => {
      const res = await updatePartnershipMarqueeSettingsAction(marqueeConfig)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setMarqueeConfig(res.settings)
      toast.success("Infinite marquee settings saved!")
      router.refresh()
    })
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadMediaFile(file, "banners")
      setForm((prev) => ({ ...prev, logoUrl: res.url }))
      toast.success("Partner logo uploaded!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload logo.")
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = editingId
        ? await updatePartnershipItemAction(editingId, form)
        : await createPartnershipItemAction(form)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(editingId ? "Partnership updated!" : "Partnership added to marquee!")
      resetForm()
      router.refresh()
    })
  }

  function handleToggle(item: PartnershipItem) {
    startTransition(async () => {
      const res = await togglePartnershipItemAction(item.id, !item.isActive)
      if (!res.ok) {
        toast.error("Could not update status.")
        return
      }
      toast.success(item.isActive ? "Hidden from marquee" : "Visible on marquee")
      router.refresh()
    })
  }

  function handleReorder(id: string, direction: "up" | "down") {
    startTransition(async () => {
      const res = await reorderPartnershipItemAction(id, direction)
      if (!res.ok) {
        toast.error("Could not reorder item.")
        return
      }
      router.refresh()
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deletePartnershipItemAction(id)
      if (!res.ok) {
        toast.error("Could not delete item.")
        return
      }
      if (editingId === id) resetForm()
      toast.success("Partnership item deleted.")
      router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Partnerships &amp; Infinite Marquee Manager
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage official partners, logos, links, display order, active status, and continuous
            non-pausing marquee settings displayed above &ldquo;How It Works&rdquo; on the Homepage
            and on the Partnerships page.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <a href="/admin/referrals#creator-applications">
            Manage Creator Applications &amp; Exact Referral Codes
            <ExternalLink className="ml-1.5 size-3.5" />
          </a>
        </Button>
      </div>

      {/* Incoming User Dashboard Partnership Applications */}
      <Card id="partnership-applications" className="border-primary/30">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="size-5 text-primary" />
                Incoming Partnership &amp; Paid Ad Applications
                {pendingAppsCount > 0 && (
                  <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    {pendingAppsCount} Pending
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Review partnership submissions sent from the User Dashboard. Approving assigns an
                active Partnership Referral Code and can automatically publish the brand to the
                Infinite Marquee.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "pending", "approved", "rejected"] as const).map((tab) => {
                const count =
                  tab === "all"
                    ? initialApplications.length
                    : initialApplications.filter((a) => a.status === tab).length
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAppFilter(tab)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      appFilter === tab
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab} ({count})
                  </button>
                )
              })}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {filteredApplications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 py-8 text-center text-sm text-muted-foreground">
              {appFilter === "all"
                ? "No partnership applications submitted yet."
                : `No ${appFilter} partnership applications.`}
            </div>
          ) : (
            filteredApplications.map((app) => {
              const isBusy = reviewingAppId === app.id
              const codeValue =
                appCustomCodes[app.id] ?? app.referralCode ?? app.requestedReferralCode ?? ""
              const noteValue = appAdminNotes[app.id] ?? app.adminNote ?? ""
              const publishChecked = appPublishToMarquee[app.id] ?? true
              const logoSrc = resolveImageUrl(app.logoUrl)

              return (
                <div
                  key={app.id}
                  className="rounded-xl border border-border/80 bg-secondary/15 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {logoSrc ? (
                        <img
                          src={logoSrc}
                          alt={app.brandName}
                          className="h-11 w-16 shrink-0 rounded-lg border border-border/60 bg-black/50 p-1.5 object-contain"
                        />
                      ) : (
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                          <Handshake className="size-5" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-heading text-base font-bold">{app.brandName}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {AD_TIER_LABELS[app.adTier] ?? app.adTier}
                          </Badge>
                          {app.status === "pending" && (
                            <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40 gap-1">
                              <Clock className="size-3" /> Pending
                            </Badge>
                          )}
                          {app.status === "approved" && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 gap-1">
                              <CheckCircle2 className="size-3" /> Approved
                            </Badge>
                          )}
                          {app.status === "rejected" && (
                            <Badge variant="destructive" className="gap-1">
                              <XCircle className="size-3" /> Rejected
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm font-medium text-foreground/90">{app.headline}</p>
                        {app.tagline && (
                          <p className="text-xs text-muted-foreground">Offer / Tagline: {app.tagline}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                          <span>
                            Applicant: <strong className="text-foreground">{app.applicantName}</strong>{" "}
                            ({app.applicantEmail})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3" /> {app.contactWhatsapp}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Mail className="size-3" /> {app.contactEmail}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                          <a
                            href={app.targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            {app.targetUrl} <ExternalLink className="size-3" />
                          </a>
                          {app.requestedReferralCode && (
                            <span className="text-muted-foreground">
                              Requested Code:{" "}
                              <code className="rounded bg-background/70 px-1.5 py-0.5 font-mono text-primary">
                                {app.requestedReferralCode}
                              </code>
                            </span>
                          )}
                          {app.referralCode && (
                            <span className="text-emerald-400 font-semibold">
                              Active Partner Code:{" "}
                              <code className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 font-mono">
                                {app.referralCode}
                              </code>
                            </span>
                          )}
                        </div>
                        {app.notes && (
                          <p className="text-xs text-muted-foreground bg-background/50 rounded-lg border border-border/50 px-2.5 py-1.5 mt-1.5">
                            Applicant Notes: {app.notes}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {new Date(app.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Admin Review Controls */}
                  <div className="grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`app-code-${app.id}`} className="text-xs">
                        Assigned Partnership Referral Code (leave blank to auto-generate)
                      </Label>
                      <Input
                        id={`app-code-${app.id}`}
                        value={codeValue}
                        onChange={(e) =>
                          setAppCustomCodes((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="e.g. HYDRA_PARTNER"
                        className="h-9 font-mono text-xs uppercase"
                        maxLength={24}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`app-note-${app.id}`} className="text-xs">
                        Admin Note (sent to applicant in notification)
                      </Label>
                      <Input
                        id={`app-note-${app.id}`}
                        value={noteValue}
                        onChange={(e) =>
                          setAppAdminNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="Optional message or rejection reason..."
                        className="h-9 text-xs"
                        maxLength={400}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={publishChecked}
                        onChange={(e) =>
                          setAppPublishToMarquee((prev) => ({
                            ...prev,
                            [app.id]: e.target.checked,
                          }))
                        }
                        className="size-4 accent-primary"
                      />
                      Also publish brand to live Infinite Marquee on approval
                    </label>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => handleReviewApplication(app, "reject")}
                      >
                        {isBusy ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <XCircle className="mr-1.5 size-3.5" />
                        )}
                        Reject
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleReviewApplication(app, "approve")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        {isBusy ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-1.5 size-3.5" />
                        )}
                        {app.status === "approved" ? "Update Approval" : "Approve & Activate"}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Live Preview */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Live Infinite Marquee Preview</CardTitle>
          <CardDescription>
            {activePreviewItems.length > 0
              ? `Showing ${activePreviewItems.length} active partner${activePreviewItems.length > 1 ? "s" : ""} in continuous non-pausing motion (${marqueeConfig.speedSeconds}s loop, ${marqueeConfig.direction}).`
              : "No active partnership items yet. Add an active partner below to display the marquee."}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-4">
          {activePreviewItems.length > 0 ? (
            <PartnershipTicker
              items={activePreviewItems}
              marqueeSettings={{ ...marqueeConfig, enabled: true }}
              compact
            />
          ) : (
            <div className="mx-6 rounded-xl border border-dashed border-border/70 py-6 text-center text-xs text-muted-foreground">
              Add an active partnership below to preview the continuous infinite marquee.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Marquee Behavior & Display Settings */}
      <Card className="border-border/80">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <SlidersHorizontal className="size-5 text-primary" />
                Infinite Marquee Settings
              </CardTitle>
              <CardDescription>
                Customize marquee speed, scroll direction, section heading, and visibility. Scrolling
                runs continuously and never pauses on hover.
              </CardDescription>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={marqueeConfig.enabled}
                onChange={(e) =>
                  setMarqueeConfig((c) => ({ ...c, enabled: e.target.checked }))
                }
                className="size-4 accent-primary"
              />
              {marqueeConfig.enabled ? "Marquee Active" : "Marquee Hidden"}
            </label>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveMarqueeSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="marqueeHeading">Section Heading *</Label>
                <Input
                  id="marqueeHeading"
                  value={marqueeConfig.heading}
                  onChange={(e) =>
                    setMarqueeConfig((c) => ({ ...c, heading: e.target.value }))
                  }
                  maxLength={80}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="marqueeSubheading">Section Subheading</Label>
                <Input
                  id="marqueeSubheading"
                  value={marqueeConfig.subheading}
                  onChange={(e) =>
                    setMarqueeConfig((c) => ({ ...c, subheading: e.target.value }))
                  }
                  maxLength={180}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="marqueeSpeed">Cycle Duration (Seconds: 1–300)</Label>
                <Input
                  id="marqueeSpeed"
                  type="number"
                  min={1}
                  max={300}
                  step="any"
                  value={marqueeConfig.speedSeconds}
                  onChange={(e) => {
                    const parsed = Number(e.target.value)
                    setMarqueeConfig((c) => ({
                      ...c,
                      speedSeconds: Number.isFinite(parsed)
                        ? Math.min(300, Math.max(1, parsed))
                        : 1,
                    }))
                  }}
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {[1, 5, 12, 24, 45].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setMarqueeConfig((c) => ({ ...c, speedSeconds: preset }))
                      }
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        marqueeConfig.speedSeconds === preset
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {preset}s
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Supports any speed from 1s (ultra-fast) to 300s (slow glide) with live preview.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="marqueeDirection">Scroll Direction</Label>
                <select
                  id="marqueeDirection"
                  value={marqueeConfig.direction}
                  onChange={(e) =>
                    setMarqueeConfig((c) => ({
                      ...c,
                      direction: e.target.value === "right" ? "right" : "left",
                    }))
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="left">Right → Left (Classic)</option>
                  <option value="right">Left → Right (Reverse)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={marqueeConfig.showBadges}
                    onChange={(e) =>
                      setMarqueeConfig((c) => ({ ...c, showBadges: e.target.checked }))
                    }
                    className="size-4 accent-primary"
                  />
                  Show partner badge labels
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingMarquee} size="sm" className="font-semibold">
                {savingMarquee ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                Save Marquee Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Add / Edit Form */}
      <Card className="border-primary/25">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Handshake className="size-5 text-primary" />
                {editingId ? "Edit Partnership Item" : "Add Partnership / Sponsor Item"}
              </CardTitle>
              <CardDescription>
                Supports transparent PNG/WebP partner logos, badges, headlines, and click-through links.
              </CardDescription>
            </div>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                <X className="mr-1 size-4" /> Cancel Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="partnerName">Partner / Brand Name *</Label>
                <Input
                  id="partnerName"
                  value={form.partnerName}
                  onChange={(e) => setForm((f) => ({ ...f, partnerName: e.target.value }))}
                  placeholder="e.g. Hydra Esports"
                  required
                  maxLength={80}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="badgeText">Badge Label (Optional)</Label>
                <Input
                  id="badgeText"
                  value={form.badgeText}
                  onChange={(e) => setForm((f) => ({ ...f, badgeText: e.target.value }))}
                  placeholder="OFFICIAL PARTNER / SPONSOR"
                  maxLength={32}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="linkUrl">Destination URL (Optional)</Label>
                <Input
                  id="linkUrl"
                  value={form.linkUrl}
                  onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="https://... or /creators"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="headline">Announcement Headline *</Label>
                <Input
                  id="headline"
                  value={form.headline}
                  onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))}
                  placeholder="Official Energy Partner for Friday Special Blast"
                  required
                  maxLength={160}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tagline">Short Tagline / Offer (Optional)</Label>
                <Input
                  id="tagline"
                  value={form.tagline}
                  onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                  placeholder="Use code RUSHX10"
                  maxLength={120}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-end">
              <div className="space-y-2">
                <Label htmlFor="logoUrl">Partner Logo URL (SVG / PNG / WebP)</Label>
                <Input
                  id="logoUrl"
                  value={form.logoUrl}
                  onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                  placeholder="https://... or pick a verified brand logo below"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-secondary/40 px-4 h-10 text-xs font-semibold hover:bg-secondary/70 transition">
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" />
                )}
                <span>{uploading ? "Uploading..." : "Upload Logo"}</span>
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            </div>

            {/* Verified Partner Brand Logo Presets */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick-Pick Verified Partner Logos
              </p>
              <div className="flex flex-wrap gap-2">
                {VERIFIED_PARTNER_LOGOS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        logoUrl: preset.url,
                        partnerName: f.partnerName || preset.name,
                      }))
                    }
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                      form.logoUrl === preset.url
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border/70 bg-secondary/30 text-muted-foreground hover:border-border hover:text-foreground"
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.name}
                      className="h-4 w-auto max-w-[76px] object-contain"
                    />
                  </button>
                ))}
              </div>
            </div>

            {form.logoUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/50 p-2.5 w-fit">
                <img
                  src={form.logoUrl}
                  alt="Logo preview"
                  className="h-7 w-auto max-w-[120px] object-contain"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setForm((f) => ({ ...f, logoUrl: "" }))}
                >
                  Remove
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="size-4 accent-primary"
                />
                Show immediately in public marquee &amp; Partnerships page
              </label>
              <Button type="submit" disabled={pending || uploading} className="glow-primary font-semibold">
                {pending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : editingId ? (
                  <Pencil className="mr-2 size-4" />
                ) : (
                  <Plus className="mr-2 size-4" />
                )}
                {editingId ? "Update Partnership" : "Add Partnership"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Existing Items Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Configured Partnerships ({initialItems.length})</CardTitle>
          <CardDescription>
            Reorder items with up/down arrows, toggle active visibility, or edit details anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {initialItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 py-10 text-center text-sm text-muted-foreground">
              No partnerships added yet.
            </div>
          ) : (
            initialItems.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/80 bg-secondary/15 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {(() => {
                    const resolvedLogo = resolveVerifiedPartnerLogo(item.partnerName, item.logoUrl)
                    return resolvedLogo ? (
                      <img
                        src={resolvedLogo}
                        alt={item.partnerName}
                        className="h-8 w-16 shrink-0 rounded bg-black/40 p-1 object-contain"
                      />
                    ) : (
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Handshake className="size-4" />
                      </div>
                    )
                  })()}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-bold">{item.partnerName}</span>
                      {item.badgeText && (
                        <Badge variant="outline" className="text-[10px]">
                          {item.badgeText}
                        </Badge>
                      )}
                      <Badge variant={item.isActive ? "default" : "secondary"}>
                        {item.isActive ? "Active" : "Hidden"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {item.headline}
                      {item.tagline ? ` — ${item.tagline}` : ""}
                    </p>
                    {item.linkUrl && (
                      <a
                        href={item.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline mt-0.5"
                      >
                        {item.linkUrl} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending || idx === 0}
                    onClick={() => handleReorder(item.id, "up")}
                    aria-label="Move up"
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending || idx === initialItems.length - 1}
                    onClick={() => handleReorder(item.id, "down")}
                    aria-label="Move down"
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending}
                    onClick={() => handleToggle(item)}
                    aria-label={item.isActive ? "Hide item" : "Show item"}
                  >
                    {item.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending}
                    onClick={() => startEdit(item)}
                    aria-label="Edit item"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    disabled={pending}
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete item"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
