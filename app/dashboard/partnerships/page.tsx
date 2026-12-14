import { requireUser } from "@/lib/session"
import { getUserPartnershipApplications } from "@/app/actions/partnerships"
import { getReferralSettings, isReferralTierEnabled } from "@/lib/referrals"
import { PartnershipApplicationForm } from "@/components/dashboard/partnership-application-form"

export const dynamic = "force-dynamic"
export const metadata = { title: "Brand Partnerships — RushX Organization" }

export default async function DashboardPartnershipsPage() {
  const user = await requireUser()
  const [applications, refSettings] = await Promise.all([
    getUserPartnershipApplications(user.id),
    getReferralSettings(),
  ])

  const partnershipReferralsEnabled = isReferralTierEnabled(refSettings, "partnership")

  return (
    <PartnershipApplicationForm
      userEmail={user.email}
      applications={applications}
      partnershipReferralsEnabled={partnershipReferralsEnabled}
    />
  )
}
