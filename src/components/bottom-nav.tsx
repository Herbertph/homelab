'use client'

import {
  ClipboardList,
  Clock,
  CreditCard,
  Home,
  MessageCircleHeart,
  Scale,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useBills } from '@/hooks/useBills'
import { useTasks } from '@/hooks/useTasks'
import { hasDueSoonBills } from '@/lib/bills'
import { currentMonthRef } from '@/lib/duedate'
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
  { href: '/balanca', label: 'Balança', icon: Scale },
  { href: '/historico', label: 'Histórico', icon: Clock },
  { href: '/casal', label: 'Casal', icon: MessageCircleHeart },
]

export function BottomNav() {
  const pathname = usePathname()
  const { tasks } = useTasks()
  const { bills } = useBills()
  const openCount = countOpen(tasks)
  const billsDue = hasDueSoonBills(bills, currentMonthRef())

  return (
    <nav aria-label="Navegação principal" className="safe-bottom fixed inset-x-0 bottom-0 z-30">
      <div className="mx-auto w-full max-w-md px-3 pb-2">
        <ul className="flex items-stretch justify-around gap-1 rounded-2xl border border-line bg-surface/95 px-1.5 py-1.5 shadow-lg shadow-black/40 backdrop-blur">
          {ITEMS.map((item) => {
            const active = pathname === item.href
            const showBadge = item.href === '/historico' && openCount > 0
            const showBillsDot = item.href === '/contas' && billsDue
            const Icon = item.icon

            const labelParts = [item.label]
            if (showBillsDot) labelParts.push('contas vencidas ou vencendo hoje')
            if (showBadge) {
              labelParts.push(`${openCount} ${openCount === 1 ? 'tarefa aberta' : 'tarefas abertas'}`)
            }

            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={labelParts.length > 1 ? labelParts.join(', ') : undefined}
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
                    {showBillsDot && (
                      <span
                        data-testid="bills-due-dot"
                        aria-hidden
                        className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-surface"
                      />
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
