'use client'

import {
  ClipboardList,
  Clock,
  CreditCard,
  Home,
  type LucideIcon,
} from 'lucide-react'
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
  { href: '/rotinas', label: 'Rotinas', icon: ClipboardList },
  { href: '/contas', label: 'Contas', icon: CreditCard },
  { href: '/historico', label: 'Histórico', icon: Clock },
]

export function BottomNav() {
  const pathname = usePathname()
  const { tasks } = useTasks()
  const openCount = countOpen(tasks)

  return (
    <nav aria-label="Navegação principal" className="safe-bottom fixed inset-x-0 bottom-0 z-30">
      <div className="mx-auto w-full max-w-md px-3 pb-2">
        <ul className="flex items-stretch justify-around gap-1 rounded-2xl border border-line bg-surface/95 px-1.5 py-1.5 shadow-lg shadow-black/40 backdrop-blur">
          {ITEMS.map((item) => {
            const active = pathname === item.href
            const showBadge = item.href === '/historico' && openCount > 0
            const Icon = item.icon
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={
                    showBadge
                      ? `${item.label}, ${openCount} ${openCount === 1 ? 'tarefa aberta' : 'tarefas abertas'}`
                      : undefined
                  }
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-semibold transition-colors',
                    active
                      ? 'bg-violet-500/10 text-violet-300'
                      : 'text-zinc-400 hover:bg-surface-2 hover:text-zinc-200',
                  )}
                >
                  <span className="relative">
                    <Icon size={21} aria-hidden />
                    {showBadge && (
                      <span
                        data-testid="open-tasks-badge"
                        aria-hidden
                        className="absolute -top-1.5 -right-2.5 min-w-[18px] rounded-full bg-red-500 px-1 py-px text-center text-[10px] font-bold leading-tight text-white ring-2 ring-surface"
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
      </div>
    </nav>
  )
}
