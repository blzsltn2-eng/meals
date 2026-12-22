import { useEffect } from 'react'
import { TabBar } from './components/TabBar'
import { PlanPage } from './pages/PlanPage'
import { RecipesPage } from './pages/RecipesPage'
import { SportPage } from './pages/SportPage'
import { TodayPage } from './pages/TodayPage'
import { useTab, type Tab } from './useTab'

const pages: Record<Tab, () => React.JSX.Element> = {
  today: TodayPage,
  plan: PlanPage,
  recipes: RecipesPage,
  sport: SportPage,
}

export function App() {
  const tab = useTab()
  const Page = pages[tab]

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  return (
    <>
      <main className="page">
        <Page />
      </main>
      <TabBar active={tab} />
    </>
  )
}
