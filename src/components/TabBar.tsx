import { TABS, type Tab } from '../useRoute'

const labels: Record<Tab, string> = { today: 'Today', plan: 'Plan', recipes: 'Recipes', sport: 'Sport' }

export function TabBar({ active }: { active: Tab }) {
  return (
    <nav className="tabbar" aria-label="Main">
      <div>
        {TABS.map((tab) => (
          <a key={tab} href={`#/${tab}`} aria-current={tab === active ? 'page' : undefined}>
            {labels[tab]}
          </a>
        ))}
      </div>
    </nav>
  )
}
