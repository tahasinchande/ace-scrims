import "server-only"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth, type SessionUser } from "@/lib/auth"
import { isAdminOrOwner, isOwnerRole, isPrimaryOwnerEmail, isStaffRole } from "@/lib/roles"

/** Returns the current session user merged with live DB account flags, or null when unauthenticated/trashed. */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const h = await headers().catch(() => null)
    if (!h) return null
    const session = await auth.api.getSession({ headers: h })
    if (!session?.user) return null
    const sessionUser = session.user as unknown as SessionUser

    try {
      const { db } = await import("@/lib/db")
      const { user } = await import("@/lib/db/schema")
      const { eq } = await import("drizzle-orm")
      const rows = await db
        .select({
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          emailVerified: user.emailVerified,
          balance: user.balance,
          banned: user.banned,
          isTrashed: user.isTrashed,
        })
        .from(user)
        .where(eq(user.id, sessionUser.id))
        .limit(1)

      const live = rows[0]
      if (!live || live.isTrashed) return null

      // Only auto-grant the Owner role to the primary owner e-mail once that e-mail is VERIFIED,
      // so nobody can claim it by registering the address without owning the mailbox.
      const primaryOwner =
        isPrimaryOwnerEmail(live.email || sessionUser.email) && Boolean(live.emailVerified)
      let resolvedRole = live.role ?? sessionUser.role
      let resolvedBanned = Boolean(live.banned)

      if (primaryOwner && (resolvedRole !== "owner" || resolvedBanned)) {
        resolvedRole = "owner"
        resolvedBanned = false
        await db
          .update(user)
          .set({ role: "owner", banned: false, updatedAt: new Date() })
          .where(eq(user.id, sessionUser.id))
          .catch(() => {})
      }

      return {
        ...sessionUser,
        name: live.name ?? sessionUser.name,
        email: live.email ?? sessionUser.email,
        image: live.image ?? sessionUser.image,
        role: resolvedRole,
        emailVerified: live.emailVerified,
        balance: live.balance,
        banned: resolvedBanned,
      }
    } catch {
      if (isPrimaryOwnerEmail(sessionUser.email) && sessionUser.emailVerified) {
        return { ...sessionUser, role: "owner", banned: false }
      }
      return sessionUser
    }
  } catch {
    return null
  }
}

/** Throws when unauthenticated or banned. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser()
  if (!u) throw new Error("Unauthorized")
  if (u.banned) throw new Error("Account suspended")
  return u
}

/**
 * Page-level guard: unlike requireUser() (which throws for server actions / API handlers),
 * this redirects so a logged-out or suspended visitor never sees an error page.
 */
export async function requirePageUser(next?: string): Promise<SessionUser> {
  const u = await getSessionUser()
  if (!u) redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in")
  if (u.banned) redirect("/")
  return u
}

/** Requires signed in user with verified email. Redirects unverified users to /verify-email. */
export async function requireVerifiedUser(): Promise<SessionUser> {
  const u = await requireUser()
  if (!u.emailVerified) {
    const { redirect } = await import("next/navigation")
    redirect("/verify-email")
  }
  return u
}

/** Throws unless the user is a moderator, admin, or owner. */
export async function requireStaff(): Promise<SessionUser> {
  const u = await requireUser()
  if (!isStaffRole(u.role)) throw new Error("Forbidden")
  return u
}

/** Throws unless the user is an admin or owner. */
export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser()
  if (!isAdminOrOwner(u.role)) throw new Error("Forbidden")
  return u
}

/** Throws unless the user is an owner. */
export async function requireOwner(): Promise<SessionUser> {
  const u = await requireUser()
  if (!isOwnerRole(u.role)) throw new Error("Forbidden")
  return u
}

/** Logs an administrative or staff action to the activity_logs table. */
export async function logActivity(
  actorId: string | null,
  actorRole: string | null,
  action: string,
  target?: string | null,
  meta?: Record<string, unknown> | null
) {
  try {
    const { db } = await import("@/lib/db")
    const { activityLogs } = await import("@/lib/db/schema")
    const { randomUUID } = await import("crypto")
    await db.insert(activityLogs).values({
      id: randomUUID(),
      actorId: actorId ?? null,
      actorRole: actorRole ?? "admin",
      action,
      target: target ?? null,
      meta: meta ?? null,
    })
  } catch (err) {
    console.warn("[Session] logActivity error:", err)
  }
}

/** Redirects non-staff to /maintenance if maintenance_mode setting is enabled, and redirects /maintenance to / when disabled. */
export async function checkMaintenanceMode() {
  let shouldRedirectToMaintenance = false
  let shouldRedirectToHome = false

  try {
    const { headers } = await import("next/headers")
    const h = await headers().catch(() => null)
    if (!h) return
    const pathname = h.get("x-invoke-path") || h.get("x-pathname") || h.get("next-url") || ""

    // Allow static assets, staff/admin portal, staff login, and API routes to bypass maintenance redirect
    if (
      pathname.startsWith("/admin") ||
      pathname.startsWith("/staff-login") ||
      pathname.startsWith("/api/") ||
      pathname.startsWith("/_next/") ||
      pathname.includes(".")
    ) {
      return
    }

    const { db } = await import("@/lib/db")
    const { settings } = await import("@/lib/db/schema")
    const { eq } = await import("drizzle-orm")
    const rows = await db.select().from(settings).where(eq(settings.key, "maintenance_mode")).limit(1)
    const isMaintenanceOn = rows[0]?.value === "true"

    const u = await getSessionUser().catch(() => null)
    const isStaff = isStaffRole(u?.role)

    if (isMaintenanceOn) {
      if (!isStaff && pathname !== "/maintenance") {
        shouldRedirectToMaintenance = true
      }
    } else {
      if (pathname === "/maintenance") {
        shouldRedirectToHome = true
      }
    }
  } catch (e) {
    // Gracefully handle dynamic server usage during static generation or build checks
    return
  }

  if (shouldRedirectToMaintenance) {
    const { redirect } = await import("next/navigation")
    redirect("/maintenance")
  }

  if (shouldRedirectToHome) {
    const { redirect } = await import("next/navigation")
    redirect("/")
  }
}
