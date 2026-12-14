"use server"

import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"
import { asc, desc, eq, inArray } from "drizzle-orm"
import { z } from "zod"
import { db, ensurePartnershipApplicationsTable } from "@/lib/db"
import { partnershipApplications, partnershipItems, user } from "@/lib/db/schema"
import { requireAdmin, requireUser, logActivity } from "@/lib/session"
import { notifyUser } from "@/lib/notify"
import { isSafeHttpOrRelativeUrl } from "@/lib/url-safety"
import {
  generateUniquePartnershipReferralCode,
  isReferralCodeTaken,
  normalizeReferralCode,
} from "@/lib/referrals"
import {
  savePartnershipMarqueeSettings,
  type PartnershipMarqueeSettings,
} from "@/lib/queries/partnerships"

const partnershipSchema = z.object({
  partnerName: z.string().trim().min(2, "Partner name is required").max(80),
  headline: z.string().trim().min(2, "Announcement text is required").max(160),
  tagline: z.string().trim().max(120).optional().or(z.literal("")),
  badgeText: z.string().trim().max(32).optional().or(z.literal("")),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isSafeHttpOrRelativeUrl(v, { allowImageDataUri: true }), {
      message: "Logo URL must be a valid https:// or relative image path.",
    }),
  linkUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isSafeHttpOrRelativeUrl(v), {
      message: "Link URL must be a valid https:// or relative path.",
    }),
  isActive: z.boolean().optional(),
})

const marqueeSettingsSchema = z.object({
  enabled: z.boolean(),
  heading: z.string().trim().min(2, "Section heading is required").max(80),
  subheading: z.string().trim().max(180),
  speedSeconds: z.coerce.number().min(1, "Duration must be at least 1 second").max(300, "Duration must be 300 seconds or less"),
  direction: z.enum(["left", "right"]),
  showBadges: z.boolean(),
})

const partnershipApplicationSchema = z.object({
  brandName: z.string().trim().min(2, "Brand or partner name is required").max(80),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isSafeHttpOrRelativeUrl(v, { allowImageDataUri: true }), {
      message: "Logo URL must be a valid https:// or relative image path.",
    }),
  headline: z.string().trim().min(3, "Headline / ad copy is required").max(160),
  tagline: z.string().trim().max(120).optional().or(z.literal("")),
  targetUrl: z
    .string()
    .trim()
    .min(6, "Please provide a valid destination URL")
    .max(500)
    .refine((v) => isSafeHttpOrRelativeUrl(v) && /^https?:\/\//i.test(v), {
      message: "Target URL must start with https:// or http://",
    }),
  contactWhatsapp: z.string().trim().min(6, "Valid WhatsApp contact number is required").max(40),
  contactEmail: z.string().trim().email("Please enter a valid contact email address").max(120),
  adTier: z.enum(["marquee_partner", "paid_ad", "sponsored_event"]).default("marquee_partner"),
  requestedReferralCode: z.string().trim().max(24).optional().or(z.literal("")),
  notes: z.string().trim().max(1200).optional().or(z.literal("")),
})

const reviewPartnershipApplicationSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(["approve", "reject"]),
  customCode: z.string().trim().max(24).optional().or(z.literal("")),
  publishToMarquee: z.boolean().optional(),
  adminNote: z.string().trim().max(500).optional().or(z.literal("")),
})

function revalidatePartnershipPaths() {
  revalidatePath("/")
  revalidatePath("/partnerships")
  revalidatePath("/scrims")
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/partnerships")
  revalidatePath("/admin/partnerships")
  revalidatePath("/admin/referrals")
}

export async function updatePartnershipMarqueeSettingsAction(
  input: PartnershipMarqueeSettings
) {
  const admin = await requireAdmin()
  const parsed = marqueeSettingsSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid marquee settings.",
    }
  }

  const saved = await savePartnershipMarqueeSettings(parsed.data)
  await logActivity(admin.id, admin.role, "partnerships.marquee_settings.update", "partnership_marquee_config", {
    enabled: saved.enabled,
    speedSeconds: saved.speedSeconds,
    direction: saved.direction,
  })
  revalidatePartnershipPaths()
  return { ok: true as const, settings: saved }
}

export async function createPartnershipItemAction(input: {
  partnerName: string
  headline: string
  tagline?: string
  badgeText?: string
  logoUrl?: string
  linkUrl?: string
  isActive?: boolean
}) {
  const admin = await requireAdmin()
  const parsed = partnershipSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid item." }
  }

  const existing = await db
    .select({ sortOrder: partnershipItems.sortOrder })
    .from(partnershipItems)
    .orderBy(asc(partnershipItems.sortOrder))
  const nextOrder =
    existing.length > 0 ? Math.max(...existing.map((e) => Number(e.sortOrder || 0))) + 1 : 0

  const id = randomUUID()
  await db.insert(partnershipItems).values({
    id,
    partnerName: parsed.data.partnerName,
    headline: parsed.data.headline,
    tagline: parsed.data.tagline || null,
    badgeText: parsed.data.badgeText || null,
    logoUrl: parsed.data.logoUrl || null,
    linkUrl: parsed.data.linkUrl || null,
    isActive: parsed.data.isActive ?? true,
    sortOrder: nextOrder,
  })

  await logActivity(admin.id, admin.role, "partnerships.create", id, {
    partnerName: parsed.data.partnerName,
  })
  revalidatePartnershipPaths()
  return { ok: true as const, id }
}

export async function updatePartnershipItemAction(
  id: string,
  input: {
    partnerName: string
    headline: string
    tagline?: string
    badgeText?: string
    logoUrl?: string
    linkUrl?: string
    isActive?: boolean
  }
) {
  const admin = await requireAdmin()
  const parsed = partnershipSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid item." }
  }

  await db
    .update(partnershipItems)
    .set({
      partnerName: parsed.data.partnerName,
      headline: parsed.data.headline,
      tagline: parsed.data.tagline || null,
      badgeText: parsed.data.badgeText || null,
      logoUrl: parsed.data.logoUrl || null,
      linkUrl: parsed.data.linkUrl || null,
      ...(typeof parsed.data.isActive === "boolean" ? { isActive: parsed.data.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(partnershipItems.id, id))

  await logActivity(admin.id, admin.role, "partnerships.update", id, {
    partnerName: parsed.data.partnerName,
  })
  revalidatePartnershipPaths()
  return { ok: true as const }
}

export async function togglePartnershipItemAction(id: string, isActive: boolean) {
  const admin = await requireAdmin()
  await db
    .update(partnershipItems)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(partnershipItems.id, id))

  await logActivity(admin.id, admin.role, "partnerships.toggle", id, { isActive })
  revalidatePartnershipPaths()
  return { ok: true as const }
}

export async function reorderPartnershipItemAction(id: string, direction: "up" | "down") {
  const admin = await requireAdmin()
  const all = await db
    .select({ id: partnershipItems.id, sortOrder: partnershipItems.sortOrder })
    .from(partnershipItems)
    .orderBy(asc(partnershipItems.sortOrder), asc(partnershipItems.createdAt))

  const idx = all.findIndex((item) => item.id === id)
  if (idx === -1) return { ok: false as const, error: "Item not found." }
  const swapIdx = direction === "up" ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= all.length) return { ok: true as const }

  const reordered = [...all]
  const [moved] = reordered.splice(idx, 1)
  reordered.splice(swapIdx, 0, moved)

  await Promise.all(
    reordered.map((item, newOrder) =>
      db
        .update(partnershipItems)
        .set({ sortOrder: newOrder, updatedAt: new Date() })
        .where(eq(partnershipItems.id, item.id))
    )
  )

  await logActivity(admin.id, admin.role, "partnerships.reorder", id, { direction })
  revalidatePartnershipPaths()
  return { ok: true as const }
}

export async function deletePartnershipItemAction(id: string) {
  const admin = await requireAdmin()
  await db.delete(partnershipItems).where(eq(partnershipItems.id, id))
  await logActivity(admin.id, admin.role, "partnerships.delete", id)
  revalidatePartnershipPaths()
  return { ok: true as const }
}

/**
 * Authenticated user submits a Brand Partnership / Paid Ad / Sponsorship application from Dashboard.
 */
export async function submitPartnershipApplicationAction(input: {
  brandName: string
  logoUrl?: string
  headline: string
  tagline?: string
  targetUrl: string
  contactWhatsapp: string
  contactEmail: string
  adTier?: "marquee_partner" | "paid_ad" | "sponsored_event"
  requestedReferralCode?: string
  notes?: string
}) {
  const sessionUser = await requireUser()
  await ensurePartnershipApplicationsTable()

  const parsed = partnershipApplicationSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid partnership application data.",
    }
  }

  const rawRequested = (parsed.data.requestedReferralCode || "").trim()
  const normalizedRequested = rawRequested ? normalizeReferralCode(rawRequested) : ""
  if (rawRequested) {
    if (normalizedRequested.length < 3 || normalizedRequested.length > 24) {
      return {
        ok: false as const,
        error: "Preferred referral code must be 3–24 characters using letters, numbers, hyphens (-), or underscores (_).",
      }
    }
    if (await isReferralCodeTaken(normalizedRequested)) {
      return {
        ok: false as const,
        error: `Referral code "${normalizedRequested}" is already taken. Please choose another code.`,
      }
    }
  }

  const existingPending = await db
    .select({ id: partnershipApplications.id, status: partnershipApplications.status })
    .from(partnershipApplications)
    .where(eq(partnershipApplications.userId, sessionUser.id))
    .orderBy(desc(partnershipApplications.createdAt))
    .limit(1)

  if (existingPending[0]?.status === "pending") {
    return {
      ok: false as const,
      error: "You already have a partnership application pending review. We will notify you once processed.",
    }
  }

  const id = randomUUID()
  await db.insert(partnershipApplications).values({
    id,
    userId: sessionUser.id,
    brandName: parsed.data.brandName,
    logoUrl: parsed.data.logoUrl || null,
    headline: parsed.data.headline,
    tagline: parsed.data.tagline || null,
    targetUrl: parsed.data.targetUrl,
    contactWhatsapp: parsed.data.contactWhatsapp,
    contactEmail: parsed.data.contactEmail,
    adTier: parsed.data.adTier,
    requestedReferralCode: normalizedRequested || null,
    notes: parsed.data.notes || null,
    status: "pending",
    referralCode: null,
    marqueeItemId: null,
  })

  await logActivity(sessionUser.id, sessionUser.role, "partnership_application.submit", id, {
    brandName: parsed.data.brandName,
    adTier: parsed.data.adTier,
    requestedReferralCode: normalizedRequested || null,
  })

  revalidatePartnershipPaths()
  return { ok: true as const, id }
}

export async function getUserPartnershipApplications(userId: string) {
  await ensurePartnershipApplicationsTable()
  return db
    .select()
    .from(partnershipApplications)
    .where(eq(partnershipApplications.userId, userId))
    .orderBy(desc(partnershipApplications.createdAt))
    .limit(20)
}

export async function getAllPartnershipApplications() {
  await requireAdmin()
  await ensurePartnershipApplicationsTable()

  const rows = await db
    .select()
    .from(partnershipApplications)
    .orderBy(desc(partnershipApplications.createdAt))
    .limit(200)

  const userIds = [...new Set(rows.map((r) => r.userId))]
  const userRows =
    userIds.length > 0
      ? await db
          .select({ id: user.id, name: user.name, email: user.email })
          .from(user)
          .where(inArray(user.id, userIds))
      : []
  const userMap = new Map(userRows.map((u) => [u.id, u]))

  return rows.map((app) => ({
    ...app,
    applicantName: userMap.get(app.userId)?.name ?? "Unknown User",
    applicantEmail: userMap.get(app.userId)?.email ?? "",
  }))
}

/**
 * Admin review for incoming Partnership Applications:
 * - Approving auto-generates (or assigns exact) unique Partnership Referral Code and optionally
 *   publishes the brand directly into the live Infinite Marquee (`partnership_items`).
 * - Rejecting updates status + admin note and notifies the applicant.
 */
export async function reviewPartnershipApplicationAction(input: {
  applicationId: string
  decision: "approve" | "reject"
  customCode?: string
  publishToMarquee?: boolean
  adminNote?: string
}) {
  const admin = await requireAdmin()
  await ensurePartnershipApplicationsTable()

  const parsed = reviewPartnershipApplicationSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid review request." }
  }

  const rows = await db
    .select()
    .from(partnershipApplications)
    .where(eq(partnershipApplications.id, parsed.data.applicationId))
    .limit(1)
  const app = rows[0]
  if (!app) {
    return { ok: false as const, error: "Partnership application not found." }
  }

  const now = new Date()

  if (parsed.data.decision === "approve") {
    const rawCustom = (parsed.data.customCode || "").trim()
    const adminCustomCode = rawCustom ? normalizeReferralCode(rawCustom) : ""
    const applicantRequested = normalizeReferralCode(app.requestedReferralCode)

    let finalCode: string
    if (rawCustom) {
      if (adminCustomCode.length < 3 || adminCustomCode.length > 24) {
        return {
          ok: false as const,
          error: "Referral code must be 3–24 characters using letters, numbers, hyphens (-), or underscores (_).",
        }
      }
      if (await isReferralCodeTaken(adminCustomCode, app.id)) {
        return {
          ok: false as const,
          error: `Referral code "${adminCustomCode}" is already assigned. Choose another code.`,
        }
      }
      finalCode = adminCustomCode
    } else if (app.referralCode) {
      finalCode = app.referralCode
    } else if (
      applicantRequested.length >= 3 &&
      !(await isReferralCodeTaken(applicantRequested, app.id))
    ) {
      finalCode = applicantRequested
    } else {
      finalCode = await generateUniquePartnershipReferralCode(app.brandName)
    }

    let marqueeItemId = app.marqueeItemId
    const shouldPublish = parsed.data.publishToMarquee !== false

    if (shouldPublish) {
      const badgeLabel =
        app.adTier === "paid_ad"
          ? "FEATURED AD"
          : app.adTier === "sponsored_event"
            ? "EVENT SPONSOR"
            : "OFFICIAL PARTNER"

      if (marqueeItemId) {
        await db
          .update(partnershipItems)
          .set({
            partnerName: app.brandName,
            headline: app.headline,
            tagline: app.tagline,
            logoUrl: app.logoUrl,
            linkUrl: app.targetUrl,
            badgeText: badgeLabel,
            isActive: true,
            updatedAt: now,
          })
          .where(eq(partnershipItems.id, marqueeItemId))
      } else {
        const existingItems = await db
          .select({ sortOrder: partnershipItems.sortOrder })
          .from(partnershipItems)
          .orderBy(asc(partnershipItems.sortOrder))
        const nextOrder =
          existingItems.length > 0
            ? Math.max(...existingItems.map((e) => Number(e.sortOrder || 0))) + 1
            : 0
        marqueeItemId = randomUUID()
        await db.insert(partnershipItems).values({
          id: marqueeItemId,
          partnerName: app.brandName,
          headline: app.headline,
          tagline: app.tagline,
          badgeText: badgeLabel,
          logoUrl: app.logoUrl,
          linkUrl: app.targetUrl,
          isActive: true,
          sortOrder: nextOrder,
        })
      }
    }

    await db
      .update(partnershipApplications)
      .set({
        status: "approved",
        referralCode: finalCode,
        marqueeItemId,
        adminNote: parsed.data.adminNote || null,
        reviewedBy: admin.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(partnershipApplications.id, app.id))

    await notifyUser(
      app.userId,
      "announcement",
      "Partnership Application Approved!",
      `Your brand "${app.brandName}" has been approved as a RushX Organization Partner! Your exclusive Partnership Referral Code is ${finalCode}.${shouldPublish ? " Your brand has also been published to the live Partner Showcase." : ""}`,
      "/dashboard/partnerships"
    )

    await logActivity(admin.id, admin.role, "partnership_application.approve", app.id, {
      brandName: app.brandName,
      referralCode: finalCode,
      publishedToMarquee: shouldPublish,
    })

    revalidatePartnershipPaths()
    return { ok: true as const, referralCode: finalCode, marqueeItemId }
  }

  await db
    .update(partnershipApplications)
    .set({
      status: "rejected",
      referralCode: null,
      adminNote: parsed.data.adminNote || null,
      reviewedBy: admin.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(partnershipApplications.id, app.id))

  await notifyUser(
    app.userId,
    "announcement",
    "Partnership Application Update",
    parsed.data.adminNote
      ? `Your partnership application for "${app.brandName}" was not approved. Admin note: ${parsed.data.adminNote}`
      : `Your partnership application for "${app.brandName}" was not approved at this time. You may update your details and reapply.`,
    "/dashboard/partnerships"
  )

  await logActivity(admin.id, admin.role, "partnership_application.reject", app.id, {
    brandName: app.brandName,
    adminNote: parsed.data.adminNote || null,
  })

  revalidatePartnershipPaths()
  return { ok: true as const }
}
