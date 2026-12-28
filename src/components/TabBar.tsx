import { TABS, type Tab } from '../useRoute'
import { tr } from '../lib/language'

const labels: Record<Tab, string> = { today: tr('Today', 'Ma'), plan: tr('Plan', 'Terv'), recipes: tr('Recipes', 'Receptek'), sport: 'Sport' }

export function TabBar({ active }: { active: Tab }) {
  return (
    <nav className="tabbar" aria-label={tr('Main', 'Fő menü')}>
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
