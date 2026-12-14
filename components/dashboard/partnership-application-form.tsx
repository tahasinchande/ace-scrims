"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Handshake,
  Upload,
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Megaphone,
  Trophy,
  Send,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { uploadMediaFile } from "@/lib/client-upload"
import { resolveImageUrl } from "@/lib/image-url"
import { submitPartnershipApplicationAction } from "@/app/actions/partnerships"
import type { PartnershipApplication } from "@/lib/db/schema"

const TIER_OPTIONS = [
  {
    id: "marquee_partner" as const,
    label: "Official Marquee Partner",
    desc: "Featured in the homepage infinite partner marquee + exclusive Partnership Referral Code.",
    icon: Handshake,
  },
  {
    id: "paid_ad" as const,
    label: "Featured Paid Ad / Banner",
    desc: "Promotional brand spotlight across RushX Organization lobbies & announcements.",
    icon: Megaphone,
  },
  {
    id: "sponsored_event" as const,
    label: "Sponsored Scrim / Tournament",
    desc: "Co-brand a Friday Blast or Champion Rush tournament with custom prize pool.",
    icon: Trophy,
  },
]

export function PartnershipApplicationForm({
  userEmail,
  applications,
  partnershipReferralsEnabled,
}: {
  userEmail: string
  applications: PartnershipApplication[]
  partnershipReferralsEnabled: boolean
}) {
  const router = useRouter()
  const [submitting, startSubmit] = useTransition()
  const [uploading, setUploading] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const [brandName, setBrandName] = useState("")
  const [logoUrl, setLogoUrl] = useState("")
  const [headline, setHeadline] = useState("")
  const [tagline, setTagline] = useState("")
  const [targetUrl, setTargetUrl] = useState("")
  const [contactWhatsapp, setContactWhatsapp] = useState("")
  const [contactEmail, setContactEmail] = useState(userEmail || "")
  const [adTier, setAdTier] = useState<"marquee_partner" | "paid_ad" | "sponsored_event">(
    "marquee_partner"
  )
  const [requestedReferralCode, setRequestedReferralCode] = useState("")
  const [notes, setNotes] = useState("")

  const hasPending = applications.some((a) => a.status === "pending")
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://rushxorg.online"

  function copy(key: string, value: string) {
    if (!value) return
    navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key)
      toast.success("Copied to clipboard")
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
    })
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadMediaFile(file, "banners")
      setLogoUrl(res.url)
      toast.success("Brand logo uploaded!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload logo.")
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startSubmit(async () => {
      const res = await submitPartnershipApplicationAction({
        brandName,
        logoUrl,
        headline,
        tagline,
        targetUrl,
        contactWhatsapp,
        contactEmail,
        adTier,
        requestedReferralCode,
        notes,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success("Partnership application submitted! Our team will review it shortly.")
      setBrandName("")
      setLogoUrl("")
      setHeadline("")
      setTagline("")
      setTargetUrl("")
      setRequestedReferralCode("")
      setNotes("")
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-white">
          Brand Partnerships &amp; Advertising
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Apply to feature your brand, esports org, or store in the RushX Organization Partner
          Showcase and receive a dedicated Partnership Referral Code upon approval.
        </p>
      </div>

      {/* Existing Applications & Approved Partner Codes */}
      {applications.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-300">
            Your Partnership Applications ({applications.length})
          </h2>
          <div className="grid gap-4">
            {applications.map((app) => {
              const inviteLink = app.referralCode
                ? `${origin}/sign-up?ref=${encodeURIComponent(app.referralCode)}`
                : ""
              return (
                <Card
                  key={app.id}
                  className={
                    app.status === "approved"
                      ? "border-emerald-500/35 bg-emerald-500/[0.04]"
                      : app.status === "rejected"
                        ? "border-rose-500/30 bg-rose-500/[0.03]"
                        : "border-amber-500/30 bg-amber-500/[0.03]"
                  }
                >
                  <CardContent className="pt-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {app.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveImageUrl(app.logoUrl)}
                            alt={app.brandName}
                            className="size-12 rounded-xl border border-white/10 bg-black/40 object-contain p-1 shrink-0"
                          />
                        ) : (
                          <div className="flex size-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 shrink-0">
                            <Handshake className="size-5 text-primary" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-white truncate">
                              {app.brandName}
                            </h3>
                            <Badge variant="outline" className="text-[10px] uppercase">
                              {app.adTier.replace("_", " ")}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5">{app.headline}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Submitted {new Date(app.createdAt).toLocaleDateString()} ·{" "}
                            <a
                              href={app.targetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              {app.targetUrl}
                              <ExternalLink className="size-3" />
                            </a>
                          </p>
                        </div>
                      </div>

                      {app.status === "approved" ? (
                        <Badge className="bg-emerald-600 text-white gap-1">
                          <CheckCircle2 className="size-3.5" /> Approved
                        </Badge>
                      ) : app.status === "rejected" ? (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="size-3.5" /> Not Approved
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-amber-400/40 bg-amber-500/15 text-amber-300 gap-1"
                        >
                          <Clock className="size-3.5" /> Pending Review
                        </Badge>
                      )}
                    </div>

                    {app.status === "approved" && app.referralCode && (
                      <div className="rounded-xl border border-emerald-500/30 bg-black/30 p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                              <Sparkles className="size-3.5" />
                              Official Partnership Referral Code
                              {!partnershipReferralsEnabled && " (Program Paused)"}
                            </p>
                            <code className="font-mono text-xl font-bold tracking-wider text-emerald-400">
                              {app.referralCode}
                            </code>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => copy(`code-${app.id}`, app.referralCode!)}
                          >
                            {copiedKey === `code-${app.id}` ? (
                              <Check className="size-3.5 mr-1.5" />
                            ) : (
                              <Copy className="size-3.5 mr-1.5" />
                            )}
                            Copy Code
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <Input value={inviteLink} readOnly className="font-mono text-xs h-8" />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => copy(`link-${app.id}`, inviteLink)}
                            className="h-8 shrink-0"
                          >
                            {copiedKey === `link-${app.id}` ? (
                              <Check className="size-3.5" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </Button>
                        </div>
                        {app.marqueeItemId && (
                          <p className="text-[11px] text-emerald-300/90">
                            Live in the Homepage &amp; Partnerships Infinite Marquee showcase.
                          </p>
                        )}
                      </div>
                    )}

                    {app.adminNote && (
                      <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
                        <strong className="text-white">Admin Note:</strong> {app.adminNote}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Partnership Application Form */}
      <Card className="dc-surface border-primary/25">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-xl uppercase">
            <Handshake className="size-5 text-primary" />
            Submit Partnership / Ad Application
          </CardTitle>
          <CardDescription>
            Provide your brand details, logo, and promotional copy. Once approved by an admin, your
            exclusive Partnership Referral Code is automatically generated and your brand can go live
            in the Infinite Marquee.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasPending ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-200">
              You currently have a partnership application under review. You&apos;ll receive a
              notification here once our admin team finishes reviewing it.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Tier Selection */}
              <div className="space-y-2">
                <Label>Partnership / Ad Tier</Label>
                <div className="grid gap-3 md:grid-cols-3">
                  {TIER_OPTIONS.map((tier) => {
                    const selected = adTier === tier.id
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setAdTier(tier.id)}
                        className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                          selected
                            ? "border-primary bg-primary/15 text-white"
                            : "border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]"
                        }`}
                      >
                        <tier.icon
                          className={`size-4 ${selected ? "text-primary" : "text-slate-400"}`}
                        />
                        <span className="text-xs font-bold uppercase tracking-wide">
                          {tier.label}
                        </span>
                        <span className="text-[11px] text-slate-400 leading-relaxed">
                          {tier.desc}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="partner-brand-name">Brand / Organization Name *</Label>
                  <Input
                    id="partner-brand-name"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="e.g. Hydra Gaming Gear"
                    required
                    maxLength={80}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-target-url">Target Website / Social URL *</Label>
                  <Input
                    id="partner-target-url"
                    type="url"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://yourbrand.com"
                    required
                    maxLength={500}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="partner-headline">Headline / Ad Copy *</Label>
                  <Input
                    id="partner-headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. Official Gaming Peripherals Partner — 15% OFF for RushX Players"
                    required
                    maxLength={160}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-tagline">Short Tagline (Optional)</Label>
                  <Input
                    id="partner-tagline"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="e.g. Built for competitive mobile esports"
                    maxLength={120}
                  />
                </div>
              </div>

              {/* Brand Logo Upload or URL */}
              <div className="space-y-2">
                <Label htmlFor="partner-logo-url">Brand Logo (Upload or Image URL)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    id="partner-logo-url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://... or upload PNG/WebP logo"
                    className="flex-1 min-w-[220px]"
                    maxLength={500}
                  />
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/[0.08] transition">
                    {uploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    <span>{uploading ? "Uploading..." : "Upload Logo"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                  {logoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveImageUrl(logoUrl)}
                      alt="Logo preview"
                      className="size-10 rounded-lg border border-white/15 bg-black/40 object-contain p-1"
                    />
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="partner-whatsapp">Contact WhatsApp *</Label>
                  <Input
                    id="partner-whatsapp"
                    value={contactWhatsapp}
                    onChange={(e) => setContactWhatsapp(e.target.value)}
                    placeholder="+8801XXXXXXXXX"
                    required
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-email">Contact Email *</Label>
                  <Input
                    id="partner-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="partner@brand.com"
                    required
                    maxLength={120}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-ref-code">Preferred Referral Code (Optional)</Label>
                  <Input
                    id="partner-ref-code"
                    value={requestedReferralCode}
                    onChange={(e) =>
                      setRequestedReferralCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "")
                      )
                    }
                    placeholder="e.g. HYDRA2026"
                    maxLength={24}
                    className="font-mono uppercase"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="partner-notes">Campaign Notes / Sponsorship Goals (Optional)</Label>
                <Textarea
                  id="partner-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  maxLength={1200}
                  placeholder="Share any preferred schedule, sponsorship budget, or custom promotional goals..."
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={submitting || uploading}
                  className="glow-primary font-display font-bold uppercase tracking-wide"
                >
                  {submitting ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 size-4" />
                  )}
                  Submit Partnership Application
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
