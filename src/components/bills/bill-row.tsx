'use client'

import {
  CheckCircle2,
  Clock,
  CreditCard,
  GraduationCap,
  Home,
  Receipt,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useProfile } from '@/components/profile'
import { useBillSheet } from '@/components/bills/bill-sheet'
import { useToast } from '@/components/toast'
import { useBills } from '@/hooks/useBills'
import { dueAlert } from '@/lib/bills'
import { cn } from '@/lib/cn'
import { formatCurrency } from '@/lib/currency'
import { ASSIGNEE_LABELS, PROFILE_LABELS, type Bill, type BillCategory } from '@/lib/types'

const categoryIcons: Record<BillCategory, LucideIcon> = {
  MORADIA: Home,
  UTILIDADES: Zap,
  ASSINATURAS: Wifi,
  CARTAO: CreditCard,
  EDUCACAO: GraduationCap,
  OUTROS: Receipt,
}

const categoryTones: Record<BillCategory, string> = {
  MORADIA: 'bg-blue-500/15 text-blue-300',
  UTILIDADES: 'bg-amber-400/15 text-amber-300',
  ASSINATURAS: 'bg-violet-500/15 text-violet-300',
  CARTAO: 'bg-fuchsia-500/15 text-fuchsia-300',
  EDUCACAO: 'bg-emerald-500/15 text-emerald-300',
  OUTROS: 'bg-zinc-500/15 text-zinc-300',
}

export function BillRow({ bill }: { bill: Bill }) {
  const { profile } = useProfile()
  const { payBill, unpayBill } = useBills()
  const { notify } = useToast()
  const { openEdit } = useBillSheet()
  const [busy, setBusy] = useState(false)

  const Icon = categoryIcons[bill.category] ?? Receipt
  const paid = bill.status === 'PAGO'
  const alert = dueAlert(bill)

  async function handleUndo() {
    const result = await unpayBill(bill.id)
    notify(
      result.ok ? 'Pagamento desfeito.' : (result.errors.form ?? 'Não foi possível desfazer.'),
    )
  }

  async function handlePay() {
    if (!profile || paid) return
    setBusy(true)
    const result = await payBill(bill.id, profile)
    setBusy(false)

    if (!result.ok) {
      notify(result.errors.form ?? 'Não foi possível marcar como paga.')
      return
    }
    if (!result.data.changed) {
      notify('Essa conta já estava paga.')
      return
    }
    notify(`Conta paga por ${PROFILE_LABELS[profile]}.`, { label: 'Desfazer', onClick: handleUndo })
  }

  return (
    <article
      data-testid="bill-row"
      className={cn(
        'rounded-2xl border bg-surface p-3.5',
        paid ? 'border-line' : alert === 'overdue' ? 'border-red-500/40' : 'border-line',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            'mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
            categoryTones[bill.category] ?? categoryTones.OUTROS,
          )}
        >
          <Icon size={20} />
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <button
            type="button"
            onClick={() => openEdit(bill)}
            className="block w-full text-left text-base leading-snug font-bold text-zinc-100"
          >
            {bill.title}
          </button>

          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-400">
            <span className="font-semibold text-zinc-200">{formatCurrency(bill.amount)}</span>
            <span aria-hidden>•</span>
            <span>vence dia {bill.dueDay}</span>
            {alert && (
              <>
                <span aria-hidden>•</span>
                <span className={alert === 'today' ? 'font-semibold text-amber-300' : 'font-semibold text-red-300'}>
                  {alert === 'today' ? 'vence hoje' : 'atrasada'}
                </span>
              </>
            )}
            <span aria-hidden>•</span>
            <span>{paid ? `PAGO por ${ASSIGNEE_LABELS[bill.paidBy]}` : 'PENDENTE'}</span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase',
              paid
                ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : 'border-amber-400/40 bg-amber-400/10 text-amber-300',
            )}
          >
            {paid ? <CheckCircle2 size={12} aria-hidden /> : <Clock size={12} aria-hidden />}
            {paid ? 'PAGO' : 'PENDENTE'}
          </span>

          <button
            type="button"
            onClick={handlePay}
            disabled={paid || busy || !profile}
            className="min-h-9 rounded-lg border border-line bg-surface-2 px-2.5 text-[11px] font-semibold text-zinc-200 transition-colors hover:border-zinc-600 disabled:opacity-50"
          >
            Marcar como Pago
          </button>
        </div>
      </div>
    </article>
  )
}
