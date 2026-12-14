import type { Metadata } from "next"
import { requirePageUser } from "@/lib/session"
import { getUserDefaultInfo } from "@/lib/queries/user-info"
import { getActivePayoutMethods } from "@/lib/queries/payout-methods"
import { InfoSetupForm } from "@/components/dashboard/info-setup-form"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Info Setup — RushX Organization",
  description: "Set up your permanent squad details and prize payout account to auto-fill every scrim booking.",
}

export default async function InfoSetupPage() {
  const user = await requirePageUser()
  const [defaultInfo, payoutMethods] = await Promise.all([
    getUserDefaultInfo(user.id),
    getActivePayoutMethods(),
  ])

  return <InfoSetupForm initialData={defaultInfo} payoutMethods={payoutMethods} />
}
