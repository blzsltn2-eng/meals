import { TABS, type Tab } from '../useTab'

const tabs: Record<Tab, { label: string; icon: React.ReactNode }> = {
  today: {
    label: 'Today',
    icon: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  },
  plan: {
    label: 'Plan',
    icon: <><rect x="4" y="5.5" width="16" height="15" rx="3.5" /><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" /></>,
  },
  recipes: {
    label: 'Recipes',
    icon: <><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0Z" /><path d="M9 8c-1.2-1.4 1.2-2.4 0-4M14 8c-1.2-1.4 1.2-2.4 0-4" /></>,
  },
  sport: {
    label: 'Sport',
    icon: <path d="M7 7v10M17 7v10M3.5 9.5v5M20.5 9.5v5M7 12h10" />,
  },
}

export function TabBar({ active }: { active: Tab }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((tab) => (
        <a key={tab} href={`#/${tab}`} aria-current={tab === active ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{tabs[tab].icon}</svg>
          {tabs[tab].label}
        </a>
      ))}
    </nav>
  )
}
