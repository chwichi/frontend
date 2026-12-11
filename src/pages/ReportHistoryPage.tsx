import ComingSoon from '../components/ComingSoon'
import PageHeader from '../components/PageHeader'

function ReportHistoryPage() {
  return (
    <>
      <PageHeader title="지난 레포트" backTo="/report" />
      <ComingSoon text="지난 레포트 목록을 준비하고 있어요." />
    </>
  )
}

export default ReportHistoryPage
