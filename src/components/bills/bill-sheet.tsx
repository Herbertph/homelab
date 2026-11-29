'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Check, Receipt, Save, Trash2, X } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Chip } from '@/components/chip'
import { useToast } from '@/components/toast'
import { useBills, type BillPayload } from '@/hooks/useBills'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { cn } from '@/lib/cn'
import { formatAmountInput, parseAmount } from '@/lib/currency'
import { dayKey } from '@/lib/dates'
import {
  BILL_CATEGORIES,
  BILL_CATEGORY_LABELS,
  type Bill,
  type BillCategory,
} from '@/lib/types'
import { validateBillInput } from '@/lib/validation'

function todayInSaoPaulo(): number {
  return Number(dayKey(new Date()).slice(8, 10))
}

interface BillSheetProps {
  bill: Bill | null
  onClose: () => void
}

export function BillSheet({ bill, onClose }: BillSheetProps) {
  const { createBill, updateBill, deleteBill, monthRef } = useBills()
  const { notify } = useToast()

  const [title, setTitle] = useState(bill?.title ?? '')
  const [amount, setAmount] = useState(bill ? formatAmountInput(bill.amount) : '')
  const [category, setCategory] = useState<BillCategory>(bill?.category ?? 'OUTROS')
  const [dueDay, setDueDay] = useState(bill ? String(bill.dueDay) : String(todayInSaoPaulo()))
  const [isFixed, setIsFixed] = useState(bill?.isFixed ?? false)
  const [notes, setNotes] = useState(bill?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const sheetRef = useFocusTrap<HTMLDivElement>(true, onClose)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validation = validateBillInput({
      title,
      amount,
      category,
      monthRef: bill?.monthRef ?? monthRef,
      dueDay,
      isFixed,
      notes,
    })
    if (!validation.ok) {
      setErrors(validation.errors)
      return
    }

    const payload: BillPayload = { ...validation.data }
    setErrors({})
    setSaving(true)
    const result = bill ? await updateBill(bill.id, payload) : await createBill(payload)
    setSaving(false)

    if (!result.ok) {
      setErrors(result.errors)
      return
    }

    notify(bill ? 'Conta atualizada.' : 'Conta adicionada.')
    onClose()
  }

  async function handleDelete() {
    if (!bill) return
    setSaving(true)
    const result = await deleteBill(bill.id)
    setSaving(false)

    if (!result.ok) {
      setErrors(result.errors)
      return
    }

    notify('Conta excluída.')
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={bill ? 'Editar conta' : 'Nova conta'}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-line border-b-0 bg-surface px-5 pb-6 shadow-2xl shadow-black/60"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 -mx-5 mb-4 border-b border-line/60 bg-surface/95 px-5 pt-3 pb-3 backdrop-blur">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-600" aria-hidden />

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-zinc-100">
              {bill ? 'Editar Conta' : 'Nova Conta'}
            </h2>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-zinc-400 transition-colors hover:text-zinc-100"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="bill-title" className="block text-sm font-medium text-zinc-300">
              Título
            </label>
            <div className="relative">
              <Receipt
                size={16}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
              />
              <input
                id="bill-title"
                name="title"
                autoFocus
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Energia Enel"
                aria-invalid={Boolean(errors.title)}
                className="w-full rounded-xl border border-line bg-surface-2 py-2.5 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/25 focus:outline-none"
              />
            </div>
            {errors.title && (
              <p role="alert" className="text-xs text-red-400">
                {errors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bill-amount" className="block text-sm font-medium text-zinc-300">
                Valor
              </label>
              <div className="relative">
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-zinc-500"
                >
                  R$
                </span>
                <input
                  id="bill-amount"
                  name="amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  onBlur={() => {
                    const parsed = parseAmount(amount)
                    if (parsed !== null) setAmount(formatAmountInput(parsed))
                  }}
                  placeholder="245,90"
                  aria-invalid={Boolean(errors.amount)}
                  className="w-full rounded-xl border border-line bg-surface-2 py-2.5 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/25 focus:outline-none"
                />
              </div>
              {errors.amount && (
                <p role="alert" className="text-xs text-red-400">
                  {errors.amount}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bill-due-day" className="block text-sm font-medium text-zinc-300">
                Dia de vencimento
              </label>
              <input
                id="bill-due-day"
                name="dueDay"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value)}
                aria-invalid={Boolean(errors.dueDay)}
                className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-zinc-100 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/25 focus:outline-none"
              />
              {errors.dueDay && (
                <p role="alert" className="text-xs text-red-400">
                  {errors.dueDay}
                </p>
              )}
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-zinc-300">Categoria</legend>
            <div className="flex flex-wrap gap-2">
              {BILL_CATEGORIES.map((value) => (
                <Chip
                  key={value}
                  selected={category === value}
                  onClick={() => setCategory(value)}
                  tone="emerald"
                >
                  {BILL_CATEGORY_LABELS[value]}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-between">
            <span id="bill-fixed-label" className="text-sm font-medium text-zinc-300">
              Conta fixa mensal
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isFixed}
              aria-labelledby="bill-fixed-label"
              onClick={() => setIsFixed((current) => !current)}
              className={cn(
                'relative h-7 w-12 rounded-full border transition-colors',
                isFixed ? 'border-emerald-400/60 bg-emerald-400/80' : 'border-line bg-surface-2',
              )}
            >
              <span
                className={cn(
                  'absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-zinc-100 transition-all',
                  isFixed ? 'left-6' : 'left-1',
                )}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bill-notes" className="block text-sm font-medium text-zinc-300">
              Observações / Pix
            </label>
            <textarea
              id="bill-notes"
              name="notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Chave Pix ou link da fatura"
              aria-invalid={Boolean(errors.notes)}
              className="w-full resize-none rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/25 focus:outline-none"
            />
            {errors.notes && (
              <p role="alert" className="text-xs text-red-400">
                {errors.notes}
              </p>
            )}
          </div>

          {errors.form && (
            <p role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              {errors.form}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-[15px] font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            {bill ? <Check size={18} /> : <Save size={18} />}
            {saving ? 'Salvando...' : 'Salvar'}
          </button>

          {bill && (
            <div className="pt-1">
              {confirmingDelete ? (
                <div className="space-y-2 rounded-xl border border-red-500/40 bg-red-950/30 p-3">
                  <p className="text-sm text-red-200">
                    Excluir esta conta? Essa ação não pode ser desfeita.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={saving}
                      className="min-h-11 flex-1 rounded-lg bg-red-500 px-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="min-h-11 flex-1 rounded-lg border border-line px-3 text-sm font-semibold text-zinc-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 px-4 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10"
                >
                  <Trash2 size={16} />
                  Excluir conta
                </button>
              )}
            </div>
          )}
        </form>
      </motion.div>
    </motion.div>
  )
}

interface BillSheetProviderProps {
  children: React.ReactNode
}

const noop = () => {}

export function BillSheetProvider({ children }: BillSheetProviderProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Bill | null>(null)
  const [session, setSession] = useState(0)
  const triggerRef = useRef<HTMLElement | null>(null)

  function rememberTrigger() {
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body) triggerRef.current = active
  }

  function restoreFocus() {
    const trigger = triggerRef.current
    triggerRef.current = null
    if (trigger?.isConnected) {
      trigger.focus()
      return
    }
    document.querySelector<HTMLElement>('[aria-label="Nova conta"]')?.focus()
  }

  return (
    <BillSheetContext.Provider
      value={{
        openNew: () => {
          rememberTrigger()
          setEditing(null)
          setSession((current) => current + 1)
          setOpen(true)
        },
        openEdit: (bill: Bill) => {
          rememberTrigger()
          setEditing(bill)
          setSession((current) => current + 1)
          setOpen(true)
        },
      }}
    >
      {children}
      <AnimatePresence onExitComplete={restoreFocus}>
        {open && (
          <BillSheet
            key={session}
            bill={editing}
            onClose={() => {
              setOpen(false)
              setEditing(null)
            }}
          />
        )}
      </AnimatePresence>
    </BillSheetContext.Provider>
  )
}

interface BillSheetContextValue {
  openNew: () => void
  openEdit: (bill: Bill) => void
}

const BillSheetContext = createContext<BillSheetContextValue>({ openNew: noop, openEdit: noop })

export function useBillSheet(): BillSheetContextValue {
  return useContext(BillSheetContext)
}
