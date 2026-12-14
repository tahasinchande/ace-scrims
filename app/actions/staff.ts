"use server"

import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { scrims, results, bookings, user } from "@/lib/db/schema"
import { requireStaff, requireAdmin } from "@/lib/session"
import { notifyScrimParticipants, logActivity } from "@/lib/notify"
import { eq, and, or, ne, inArray } from "drizzle-orm"
import { z } from "zod"
import { put } from "@vercel/blob"
import {
  sendRoomCredentialsEmail,
  sendMatchResultPublishedEmail,
  sendEmailBatch,
  isEmailProviderConfigured,
  isEmailTemplateEnabled,
} from "@/lib/email"
import { resolveOrEnsureScrim, getBangladeshActiveDate } from "@/lib/queries/scrims"

// ─────────────────────────────────────────────────────────────────────────
// Staff actions: available to BOTH moderators and admins.
// Moderators may ONLY publish room credentials and results.
// ─────────────────────────────────────────────────────────────────────────

const roomSchema = z.object({
  scrimId: z.string().min(1),
  roomId: z.string().trim().min(1, "Room ID is required").max(50),
  roomPassword: z.string().trim().min(1, "Password is required").max(50),
})

export type PublishRoomState = {
  ok: boolean
  error: string | null
  emailsSent: number
  emailsFailed: number
  totalRecipients: number
  emailWarning: string | null
}

export async function publishRoom(_prev: PublishRoomState, formData: FormData): Promise<PublishRoomState> {
  try {
    const staff = await requireStaff()
    const parsed = roomSchema.safeParse({
      scrimId: formData.get("scrimId"),
      roomId: formData.get("roomId"),
      roomPassword: formData.get("roomPassword"),
    })
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid input",
        emailsSent: 0,
        emailsFailed: 0,
        totalRecipients: 0,
        emailWarning: null,
      }
    }
    const { scrimId, roomId, roomPassword } = parsed.data

    const scrim = await resolveOrEnsureScrim(scrimId)
    if (!scrim) {
      return {
        ok: false,
        error: "Scrim not found",
        emailsSent: 0,
        emailsFailed: 0,
        totalRecipients: 0,
        emailWarning: null,
      }
    }

    const isUpdated = Boolean(scrim.roomPublished && scrim.roomId)

    await db
      .update(scrims)
      .set({ roomId, roomPassword, roomPublished: true, updatedAt: new Date() })
      .where(eq(scrims.id, scrim.id))

    await notifyScrimParticipants(
      scrim.id,
      "room",
      isUpdated ? `Room details updated for ${scrim.title}` : `Room details published for ${scrim.title}`,
      isUpdated
        ? `Room ID and password for the ${scrim.startTime} scrim have been updated in your dashboard.`
        : `Room ID and password for the ${scrim.startTime} scrim are now visible in your dashboard.`,
      "/dashboard/scrims",
    )
    await logActivity(staff.id, staff.role, isUpdated ? "update_room" : "publish_room", scrim.title)

    // Send Room ID & Password Release/Update Email to confirmed teams
    let emailsSent = 0
    let emailsFailed = 0
    let totalRecipients = 0
    let emailWarning: string | null = null

    try {
      const activeDate = getBangladeshActiveDate()
      const confirmedBookings = await db
        .select({
          bookingId: bookings.id,
          teamName: bookings.teamName,
          captainName: bookings.captainName,
          slotNumber: bookings.slotNumber,
          userEmail: user.email,
          userName: user.name,
          userBanned: user.banned,
        })
        .from(bookings)
        .leftJoin(user, eq(bookings.userId, user.id))
        .where(
          and(
            or(eq(bookings.scrimId, scrim.id), eq(bookings.scrimId, scrim.slug)),
            eq(bookings.status, "confirmed"),
            eq(bookings.isTrashed, false),
            eq(bookings.isArchived, false),
            or(eq(bookings.scrimDate, scrim.scrimDate), eq(bookings.scrimDate, activeDate))
          )
        )

      const recipientMap = new Map<
        string,
        {
          email: string
          recipientName: string
          teamName: string
          slotNumber: number | null
        }
      >()
      for (const b of confirmedBookings) {
        if (b.userBanned) continue
        const rawEmail = b.userEmail?.trim().toLowerCase()
        if (rawEmail && rawEmail.includes("@") && !recipientMap.has(rawEmail)) {
          recipientMap.set(rawEmail, {
            email: rawEmail,
            recipientName: b.userName || b.captainName || "Captain",
            teamName: b.teamName,
            slotNumber: b.slotNumber ?? null,
          })
        }
      }

      const recipients = Array.from(recipientMap.values())
      totalRecipients = recipients.length

      if (recipients.length > 0) {
        const roomEmailEnabled = await isEmailTemplateEnabled("id_pass")
        if (!roomEmailEnabled) {
          emailWarning = "Room published in dashboard. Email dispatch skipped because the ID Pass template is turned OFF."
        } else if (!isEmailProviderConfigured()) {
          emailsFailed = recipients.length
          emailWarning =
            "Room published in dashboard, but no email provider is configured (set RESEND_API_KEY or SMTP credentials)."
          console.warn(`[publishRoom] ${emailWarning}`)
        } else {
          const stats = await sendEmailBatch(recipients, (r) =>
            sendRoomCredentialsEmail({
              to: r.email,
              recipientName: r.recipientName,
              teamName: r.teamName,
              scrimTitle: scrim.title,
              startTime: scrim.startTime,
              slotNumber: r.slotNumber,
              roomId,
              roomPassword,
              isUpdated,
            })
          )
          emailsSent = stats.sent
          emailsFailed = stats.failed
          if (emailsSent === 0 && emailsFailed > 0) {
            emailWarning = `Room published in dashboard, but all ${emailsFailed} notification email(s) failed to deliver.`
          } else if (emailsFailed > 0) {
            emailWarning = `Room published — emailed ${emailsSent}/${totalRecipients} teams (${emailsFailed} failed).`
          }
        }
      }
    } catch (emailDispatchErr) {
      console.warn("[Staff Action] Could not query confirmed participants for room release email:", emailDispatchErr)
      emailWarning = "Room published in dashboard, but email dispatch encountered an error."
    }

    revalidatePath("/admin/scrims")
    revalidatePath("/dashboard/scrims")
    revalidatePath("/scrims")
    revalidatePath("/")
    return { ok: true, error: null, emailsSent, emailsFailed, totalRecipients, emailWarning }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
      emailsSent: 0,
      emailsFailed: 0,
      totalRecipients: 0,
      emailWarning: null,
    }
  }
}

export async function unpublishRoom(scrimId: string): Promise<{ ok: boolean; error: string | null }> {
  try {
    const staff = await requireStaff()
    await db
      .update(scrims)
      .set({ roomPublished: false, updatedAt: new Date() })
      .where(eq(scrims.id, scrimId))
    await logActivity(staff.id, staff.role, "unpublish_room", scrimId)
    revalidatePath("/admin/scrims")
    revalidatePath("/dashboard/scrims")
    return { ok: true, error: null }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to unpublish room" }
  }
}

import { saveUploadedFile } from "@/lib/upload"

const resultSchema = z.object({
  scrimId: z.string().min(1),
  winningTeam: z.string().trim().min(1, "Winning team is required").max(100),
  kills: z.coerce.number().int().min(0).max(200),
  prizeBdt: z.coerce.number().int().min(0).max(100000),
  placement: z.coerce.number().int().min(1).max(12),
  category: z.string().default("Top 3 Prize Pool"),
})

export type PublishResultState = {
  ok: boolean
  error: string | null
  emailsSent: number
  emailsFailed: number
  totalRecipients: number
  emailWarning: string | null
}

export async function publishResult(_prev: unknown, formData: FormData): Promise<PublishResultState> {
  try {
    const staff = await requireStaff()
    const parsed = resultSchema.safeParse({
      scrimId: formData.get("scrimId"),
      winningTeam: formData.get("winningTeam"),
      kills: formData.get("kills"),
      prizeBdt: formData.get("prizeBdt"),
      placement: formData.get("placement"),
      category: formData.get("category") || "Top 3 Prize Pool",
    })
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid input",
        emailsSent: 0,
        emailsFailed: 0,
        totalRecipients: 0,
        emailWarning: null,
      }
    }

    const scrim = await resolveOrEnsureScrim(parsed.data.scrimId)
    if (!scrim) {
      return {
        ok: false,
        error: "Scrim not found",
        emailsSent: 0,
        emailsFailed: 0,
        totalRecipients: 0,
        emailWarning: null,
      }
    }

    // Multi-image upload handling
    const uploadedUrls: string[] = []
    const imageUrlsJson = formData.get("imageUrlsJson") as string | null
    if (imageUrlsJson) {
      try {
        const parsedUrls = JSON.parse(imageUrlsJson)
        if (Array.isArray(parsedUrls)) {
          uploadedUrls.push(...parsedUrls.filter((u): u is string => typeof u === "string"))
        }
      } catch {}
    }

    if (uploadedUrls.length === 0) {
      const files = formData.getAll("screenshots")
      const legacyFile = formData.get("screenshot")

      const filesToUpload: File[] = []
      if (Array.isArray(files)) {
        for (const f of files) {
          if (f instanceof File && f.size > 0) filesToUpload.push(f)
        }
      }
      if (filesToUpload.length === 0 && legacyFile instanceof File && legacyFile.size > 0) {
        filesToUpload.push(legacyFile)
      }

      for (const f of filesToUpload) {
        if (f.size > 10 * 1024 * 1024) {
          return {
            ok: false,
            error: "Image file must be under 10MB",
            emailsSent: 0,
            emailsFailed: 0,
            totalRecipients: 0,
            emailWarning: null,
          }
        }
        if (!f.type.startsWith("image/")) {
          return {
            ok: false,
            error: "All files must be images",
            emailsSent: 0,
            emailsFailed: 0,
            totalRecipients: 0,
            emailWarning: null,
          }
        }
        const url = await saveUploadedFile(f, "results")
        uploadedUrls.push(url)
      }
    }

    const primaryScreenshotUrl = uploadedUrls[0] || null
    const mvpPlayerName = (formData.get("mvpPlayerName") as string | null)?.trim() || null
    const mvpTeamName = (formData.get("mvpTeamName") as string | null)?.trim() || null
    const { getBangladeshActiveDate } = await import("@/lib/queries/scrims")
    const { pruneExpiredResults } = await import("@/lib/queries/results")
    const activeDate = getBangladeshActiveDate()
    const rawMatchDate = (formData.get("matchDate") as string | null)?.trim() || ""
    const customMatchDate = /^\d{4}-\d{2}-\d{2}$/.test(rawMatchDate)
      ? rawMatchDate
      : activeDate

    await db.insert(results).values({
      id: randomUUID(),
      scrimId: scrim.id,
      winningTeam: parsed.data.winningTeam,
      mvpPlayerName,
      mvpTeamName,
      kills: parsed.data.kills,
      prizeBdt: parsed.data.prizeBdt,
      placement: parsed.data.placement,
      category: parsed.data.category,
      screenshotUrl: primaryScreenshotUrl,
      imageUrls: uploadedUrls,
      isTrashed: false,
      matchDate: customMatchDate,
      publishedBy: staff.id,
    })

    // Automatically purge expired results older than 3 days (non-blocking)
    await pruneExpiredResults({ force: true }).catch(() => {})

    // Only update live scrim status to completed if publishing results for today's active date.
    // Historical matches published from the archive do not conflict with the active day's live scrim.
    if (customMatchDate === activeDate) {
      await db
        .update(scrims)
        .set({ status: "completed", updatedAt: new Date() })
        .where(eq(scrims.id, scrim.id))
    }

    await notifyScrimParticipants(
      scrim.id,
      "result",
      `Results published for ${scrim.title}`,
      `${parsed.data.winningTeam} won in ${parsed.data.category}. Check the results page.`,
      "/results",
    )

    // Query confirmed registered teams and their user accounts for email notifications
    let emailsSent = 0
    let emailsFailed = 0
    let totalRecipients = 0
    let emailWarning: string | null = null

    try {
      const confirmedBookings = await db
        .select({
          bookingId: bookings.id,
          teamName: bookings.teamName,
          captainName: bookings.captainName,
          userId: bookings.userId,
          userEmail: user.email,
          userName: user.name,
        })
        .from(bookings)
        .innerJoin(user, eq(bookings.userId, user.id))
        .where(
          and(
            or(eq(bookings.scrimId, scrim.id), eq(bookings.scrimId, scrim.slug)),
            eq(bookings.status, "confirmed"),
            eq(bookings.isTrashed, false),
            eq(bookings.scrimDate, customMatchDate),
            ne(user.banned, true)
          )
        )

      // Deduplicate recipients by email address
      const recipientMap = new Map<string, { email: string; name: string; teamName: string }>()
      for (const b of confirmedBookings) {
        if (b.userEmail && b.userEmail.includes("@")) {
          const normalized = b.userEmail.trim().toLowerCase()
          if (!recipientMap.has(normalized)) {
            recipientMap.set(normalized, {
              email: normalized,
              name: b.userName || b.captainName || "Player",
              teamName: b.teamName,
            })
          }
        }
      }

      totalRecipients = recipientMap.size
      if (totalRecipients > 0) {
        const resultEmailEnabled = await isEmailTemplateEnabled("result")
        if (!resultEmailEnabled) {
          emailWarning = "Result published. Email notifications skipped because the Result email template is turned OFF."
        } else if (!isEmailProviderConfigured()) {
          emailsFailed = totalRecipients
          emailWarning = "Result published, but no email provider is configured to notify teams."
          console.warn(`[publishResult] ${emailWarning}`)
        } else {
          console.log(`[publishResult] Sending match result emails to ${totalRecipients} confirmed team recipient(s)...`)
          const recipients = Array.from(recipientMap.values())
          const stats = await sendEmailBatch(recipients, (recipient) =>
            sendMatchResultPublishedEmail({
              to: recipient.email,
              recipientName: recipient.name,
              teamName: recipient.teamName,
              scrimTitle: scrim.title,
              winningTeam: parsed.data.winningTeam,
              kills: parsed.data.kills,
              prizeBdt: parsed.data.prizeBdt,
              placement: parsed.data.placement,
              category: parsed.data.category,
            })
          )
          emailsSent = stats.sent
          emailsFailed = stats.failed
          if (emailsSent === 0 && emailsFailed > 0) {
            emailWarning = `Result published, but all ${emailsFailed} notification email(s) failed.`
          } else if (emailsFailed > 0) {
            emailWarning = `Result published — emailed ${emailsSent}/${totalRecipients} teams (${emailsFailed} failed).`
          }
          console.log(`[publishResult] Completed match result email dispatch for ${scrim.title}: ${emailsSent}/${totalRecipients} sent.`)
        }
      }
    } catch (teamQueryErr) {
      console.error("[publishResult] Failed to query registered teams for result email notification:", teamQueryErr)
    }

    await logActivity(staff.id, staff.role, "publish_result", scrim.title, {
      winner: parsed.data.winningTeam,
      category: parsed.data.category,
    })

    revalidatePath("/")
    revalidatePath("/admin/results")
    revalidatePath("/results")
    revalidatePath("/dashboard/results")
    return { ok: true, error: null, emailsSent, emailsFailed, totalRecipients, emailWarning }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
      emailsSent: 0,
      emailsFailed: 0,
      totalRecipients: 0,
      emailWarning: null,
    }
  }
}

export async function markPrizeSent(resultId: string) {
  const admin = await requireAdmin()
  await db.update(results).set({ prizeStatus: "sent" }).where(eq(results.id, resultId))
  await logActivity(admin.id, admin.role, "prize_sent", resultId)
  revalidatePath("/admin/results")
  revalidatePath("/dashboard/results")
}

export async function markAllPrizesSent(resultIds?: string[]) {
  try {
    const admin = await requireAdmin()
    const validIds = Array.isArray(resultIds)
      ? resultIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      : []

    const conditions = [
      eq(results.isTrashed, false),
      ne(results.prizeStatus, "sent"),
    ]
    if (validIds.length > 0) {
      conditions.push(inArray(results.id, validIds))
    }

    const updated = await db
      .update(results)
      .set({ prizeStatus: "sent" })
      .where(and(...conditions))
      .returning({ id: results.id })

    await logActivity(admin.id, admin.role, "mark_all_prizes_sent", `${updated.length} result(s)`)
    revalidatePath("/admin/results")
    revalidatePath("/results")
    revalidatePath("/dashboard/results")

    return { ok: true, count: updated.length, error: null }
  } catch (e) {
    return { ok: false, count: 0, error: e instanceof Error ? e.message : "Failed to mark all prizes as sent" }
  }
}

const updateResultSchema = z.object({
  id: z.string().min(1),
  winningTeam: z.string().trim().min(1, "Winning team is required").max(100),
  kills: z.coerce.number().int().min(0).max(200),
  prizeBdt: z.coerce.number().int().min(0).max(100000),
  placement: z.coerce.number().int().min(1).max(12),
  category: z.string().default("Top 3 Prize Pool"),
  prizeStatus: z.enum(["pending", "sent"]).optional(),
})

export async function updateResult(_prev: unknown, formData: FormData) {
  try {
    const staff = await requireStaff()
    const parsed = updateResultSchema.safeParse({
      id: formData.get("id"),
      winningTeam: formData.get("winningTeam"),
      kills: formData.get("kills"),
      prizeBdt: formData.get("prizeBdt"),
      placement: formData.get("placement"),
      category: formData.get("category") || "Top 3 Prize Pool",
      prizeStatus: formData.get("prizeStatus") || "pending",
    })
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" }
    }

    const { id, winningTeam, kills, prizeBdt, placement, category, prizeStatus } = parsed.data

    const rows = await db.select().from(results).where(eq(results.id, id)).limit(1)
    const existing = rows[0]
    if (!existing) return { ok: false, error: "Result record not found" }

    // Multi-image upload handling if new screenshots provided
    const uploadedUrls: string[] = []
    const imageUrlsJson = formData.get("imageUrlsJson") as string | null
    if (imageUrlsJson) {
      try {
        const parsedUrls = JSON.parse(imageUrlsJson)
        if (Array.isArray(parsedUrls)) {
          uploadedUrls.push(...parsedUrls.filter((u): u is string => typeof u === "string"))
        }
      } catch {}
    }

    let finalImageUrls = (existing.imageUrls as string[]) || []
    if (uploadedUrls.length > 0) {
      finalImageUrls = uploadedUrls
    }

    const primaryScreenshotUrl = finalImageUrls[0] || existing.screenshotUrl
    const mvpPlayerName = (formData.get("mvpPlayerName") as string | null)?.trim() || existing.mvpPlayerName
    const mvpTeamName = (formData.get("mvpTeamName") as string | null)?.trim() || existing.mvpTeamName
    const rawMatchDate = (formData.get("matchDate") as string | null)?.trim() || ""
    const nextMatchDate = /^\d{4}-\d{2}-\d{2}$/.test(rawMatchDate)
      ? rawMatchDate
      : existing.matchDate

    await db
      .update(results)
      .set({
        winningTeam,
        mvpPlayerName,
        mvpTeamName,
        kills,
        prizeBdt,
        placement,
        category,
        matchDate: nextMatchDate,
        prizeStatus: prizeStatus || existing.prizeStatus,
        screenshotUrl: primaryScreenshotUrl,
        imageUrls: finalImageUrls,
      })
      .where(eq(results.id, id))

    await logActivity(staff.id, staff.role, "update_result", id, {
      winner: winningTeam,
      category,
      matchDate: nextMatchDate,
    })

    revalidatePath("/")
    revalidatePath("/admin/results")
    revalidatePath("/results")
    revalidatePath("/dashboard/results")
    return { ok: true, error: null }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to update result" }
  }
}

export async function deleteResult(resultId: string) {
  try {
    const staff = await requireStaff()
    await db
      .update(results)
      .set({
        isTrashed: true,
        deletedAt: new Date(),
      })
      .where(eq(results.id, resultId))
    await logActivity(staff.id, staff.role, "soft_delete_result", resultId)
    revalidatePath("/admin/results")
    revalidatePath("/admin/trash")
    revalidatePath("/results")
    revalidatePath("/dashboard/results")
    return { ok: true, error: null }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to delete result" }
  }
}

export async function deleteBroadcast(notificationId: string) {
  try {
    const staff = await requireStaff()
    const { notifications } = await import("@/lib/db/schema")
    await db.delete(notifications).where(eq(notifications.id, notificationId))
    await logActivity(staff.id, staff.role, "delete_broadcast", notificationId)
    revalidatePath("/dashboard/notifications")
    revalidatePath("/admin/announcements")
    return { ok: true, error: null }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to delete broadcast" }
  }
}
