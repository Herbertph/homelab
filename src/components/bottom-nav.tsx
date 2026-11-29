'use client'

import { Home, RefreshCw, Wallet, History as HistoryIcon, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTasks } from '@/hooks/useTasks'
import { countOpen } from '@/lib/filters'
import { cn } from '@/lib/cn'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

const ITEMS: NavItem[] = [
  { href: '/inicio', label: 'Início', icon: Home },
  { href: '/rotinas', label: 'Rotinas', icon: RefreshCw },
  { href: '/contas', label: 'Contas', icon: Wallet },
  { href: '/historico', label: 'Histórico', icon: HistoryIcon },
]

export function BottomNav() {
  const pathname = usePathname()
  const { tasks } = useTasks()
  const openCount = countOpen(tasks)

  return (
    <nav
      aria-label="Navegação principal"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md border-t border-line bg-surface/95 backdrop-blur"
    >
      <ul className="flex items-stretch justify-around px-2 pt-2">
        {ITEMS.map((item) => {
          const active = pathname === item.href
          const Icon = item.icon
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors',
                  active ? 'text-amber-300' : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                <span className="relative">
                  <Icon size={22} aria-hidden />
                  {item.href === '/historico' && openCount > 0 && (
                    <span
                      data-testid="open-tasks-badge"
                      className="absolute -top-1.5 -right-2.5 rounded-full bg-red-500 px-1.5 py-px text-[10px] font-bold leading-tight text-white"
                    >
                      {openCount}
                    </span>
                  )}
                </span>
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
