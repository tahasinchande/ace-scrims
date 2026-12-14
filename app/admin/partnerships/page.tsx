import {
  getAllPartnershipItems,
  getPartnershipMarqueeSettings,
} from "@/lib/queries/partnerships"
import { getAllPartnershipApplications } from "@/app/actions/partnerships"
import { AdminPartnershipsManager } from "@/components/admin/admin-partnerships-manager"

export const dynamic = "force-dynamic"

export default async function AdminPartnershipsPage() {
  const [items, marqueeSettings, applications] = await Promise.all([
    getAllPartnershipItems(),
    getPartnershipMarqueeSettings(),
    getAllPartnershipApplications(),
  ])
  return (
    <AdminPartnershipsManager
      initialItems={items}
      initialMarqueeSettings={marqueeSettings}
      initialApplications={applications}
    />
  )
}
