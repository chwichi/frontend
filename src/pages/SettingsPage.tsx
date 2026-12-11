import ComingSoon from '../components/ComingSoon'
import PageHeader from '../components/PageHeader'

function SettingsPage() {
  return (
    <>
      <PageHeader title="설정" backTo="/me" />
      <ComingSoon text="설정을 준비하고 있어요." />
    </>
  )
}

export default SettingsPage
