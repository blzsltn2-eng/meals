import { useEffect } from 'react'
import { ConfirmHost } from './components/Confirm'
import { TabBar } from './components/TabBar'
import { Toast } from './components/Toast'
import { PlanPage } from './pages/PlanPage'
import { RecipesPage } from './pages/RecipesPage'
import { SportPage } from './pages/SportPage'
import { TodayPage } from './pages/TodayPage'
import { useRoute, type Tab } from './useRoute'
import { useSwipe } from './useSwipe'

const pages: Record<Tab, () => React.JSX.Element> = {
  today: TodayPage,
  plan: PlanPage,
  recipes: RecipesPage,
  sport: SportPage,
}

export function App() {
  const { tab } = useRoute()
  const Page = pages[tab]
  const pageRef = useSwipe(tab)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  return (
    <>
      <main className="page" ref={pageRef}>
        <Page />
      </main>
      <TabBar active={tab} />
      <ConfirmHost />
      <Toast />
    </>
  )
}
