import { useEffect } from 'react'
import { ConfirmHost } from './components/Confirm'
import { TabBar } from './components/TabBar'
import { Toast } from './components/Toast'
import { PlanPage } from './pages/PlanPage'
import { RecipesPage } from './pages/RecipesPage'
import { SportPage } from './pages/SportPage'
import { TodayPage } from './pages/TodayPage'
import { SAMPLE_ON } from './sample'
import { useRoute, type Tab } from './useRoute'

const pages: Record<Tab, () => React.JSX.Element> = {
  today: TodayPage,
  plan: PlanPage,
  recipes: RecipesPage,
  sport: SportPage,
}

export function App() {
  const { tab } = useRoute()
  const Page = pages[tab]

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  return (
    <>
      {SAMPLE_ON && <p className="sample-tag">Sample data</p>}
      <main className="page">
        <Page />
      </main>
      <TabBar active={tab} />
      <ConfirmHost />
      <Toast />
    </>
  )
}
