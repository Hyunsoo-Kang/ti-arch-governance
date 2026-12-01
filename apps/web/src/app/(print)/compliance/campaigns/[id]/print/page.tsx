import { CampaignSummaryPrint } from '@/features/compliance/compliance-print'

export default async function ComplianceCampaignPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CampaignSummaryPrint id={id} />
}
