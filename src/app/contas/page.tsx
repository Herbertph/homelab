import { Receipt } from 'lucide-react'

/** Contas ships in PR 2; this placeholder keeps the tab honest (AC-17). */
export default function ContasPage() {
  return (
    <div className="space-y-4 px-4 pt-3">
      <h1 className="text-3xl font-black tracking-tight text-zinc-50">Contas</h1>

      <div className="rounded-2xl border border-line bg-surface px-5 py-10 text-center">
        <Receipt size={28} className="mx-auto text-emerald-400" aria-hidden />
        <h2 className="mt-4 text-lg font-bold text-zinc-100">Contas do mês</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
          O controle de contas chega na próxima atualização. Aqui você vai ver os vencimentos
          do mês e marcar cada pagamento em um toque.
        </p>
      </div>
    </div>
  )
}
