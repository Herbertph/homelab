// Shared domain types and labels. No Prisma or React imports here.

export const CATEGORIES = ['ROTINA', 'URGENTE', 'MANUTENCAO', 'COMPRAS', 'OUTROS'] as const
export type Category = (typeof CATEGORIES)[number]

export const PRIORITIES = ['BAIXA', 'NORMAL', 'URGENTE'] as const
export type Priority = (typeof PRIORITIES)[number]

export const STATUSES = ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'] as const
export type Status = (typeof STATUSES)[number]

export const PROFILES = ['HERBERT', 'JESSIKA'] as const
export type Profile = (typeof PROFILES)[number]

export const ASSIGNEES = ['NINGUEM', 'HERBERT', 'JESSIKA'] as const
export type Assignee = (typeof ASSIGNEES)[number]

export const RECURRENCE_RULES = ['DIARIA', 'SEMANAL', 'QUINZENAL', 'MENSAL'] as const
export type RecurrenceRule = (typeof RECURRENCE_RULES)[number]

export const BILL_CATEGORIES = [
  'MORADIA',
  'UTILIDADES',
  'ASSINATURAS',
  'CARTAO',
  'EDUCACAO',
  'OUTROS',
] as const
export type BillCategory = (typeof BILL_CATEGORIES)[number]

export const BILL_STATUSES = ['PENDENTE', 'PAGO'] as const
export type BillStatus = (typeof BILL_STATUSES)[number]

export type TaskView = 'hoje' | 'urgentes' | 'rotinas' | 'historico'

/** Task as served by the API: dates are ISO strings. */
export interface Task {
  id: string
  title: string
  description: string | null
  category: Category
  priority: Priority
  status: Status
  assignedTo: Assignee
  isRecurring: boolean
  recurrenceRule: RecurrenceRule | null
  nextDueDate: string | null
  createdAt: string
  completedAt: string | null
  completedBy: Profile | null
}

export const CATEGORY_LABELS: Record<Category, string> = {
  ROTINA: 'ROTINA',
  URGENTE: 'URGENTE',
  MANUTENCAO: 'MANUTENÇÃO',
  COMPRAS: 'COMPRAS',
  OUTROS: 'OUTROS',
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  BAIXA: 'BAIXA',
  NORMAL: 'NORMAL',
  URGENTE: 'URGENTE',
}

export const STATUS_LABELS: Record<Status, string> = {
  PENDENTE: 'PENDENTE',
  EM_ANDAMENTO: 'EM ANDAMENTO',
  CONCLUIDA: 'CONCLUÍDA',
}

export const PROFILE_LABELS: Record<Profile, string> = {
  HERBERT: 'Herbert',
  JESSIKA: 'Jéssika',
}

export const ASSIGNEE_LABELS: Record<Assignee, string> = {
  NINGUEM: 'Ninguém',
  HERBERT: 'Herbert',
  JESSIKA: 'Jéssika',
}

export const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  DIARIA: 'DIÁRIA',
  SEMANAL: 'SEMANAL',
  QUINZENAL: 'QUINZENAL',
  MENSAL: 'MENSAL',
}

/** Bill as served by the API: amounts are R$, dates are ISO strings. */
export interface Bill {
  id: string
  title: string
  amount: number
  category: BillCategory
  /** YYYY-MM the bill belongs to. */
  monthRef: string
  /** 1–31; clamped to the month's last day when computing the due date. */
  dueDay: number
  isFixed: boolean
  status: BillStatus
  paidBy: Assignee
  paidAt: string | null
  notes: string | null
  createdAt: string
}

export const BILL_CATEGORY_LABELS: Record<BillCategory, string> = {
  MORADIA: 'MORADIA',
  UTILIDADES: 'UTILIDADES',
  ASSINATURAS: 'ASSINATURAS',
  CARTAO: 'CARTÃO',
  EDUCACAO: 'EDUCAÇÃO',
  OUTROS: 'OUTROS',
}

export const BILL_STATUS_LABELS: Record<BillStatus, string> = {
  PENDENTE: 'PENDENTE',
  PAGO: 'PAGO',
}

export function isProfile(value: unknown): value is Profile {
  return typeof value === 'string' && (PROFILES as readonly string[]).includes(value)
}

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value)
}

export function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value)
}

export function isAssignee(value: unknown): value is Assignee {
  return typeof value === 'string' && (ASSIGNEES as readonly string[]).includes(value)
}

export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
}

export function isRecurrenceRule(value: unknown): value is RecurrenceRule {
  return typeof value === 'string' && (RECURRENCE_RULES as readonly string[]).includes(value)
}

export function isBillCategory(value: unknown): value is BillCategory {
  return typeof value === 'string' && (BILL_CATEGORIES as readonly string[]).includes(value)
}

export function isBillStatus(value: unknown): value is BillStatus {
  return typeof value === 'string' && (BILL_STATUSES as readonly string[]).includes(value)
}

export const CHAT_AUTHORS = ['HERBERT', 'JESSIKA', 'ASSISTANT'] as const
export type ChatAuthor = (typeof CHAT_AUTHORS)[number]

/** Chat message as served by the API: dates are ISO strings. */
export interface ChatMessage {
  id: string
  author: ChatAuthor
  content: string
  createdAt: string
}

export const CHAT_AUTHOR_LABELS: Record<ChatAuthor, string> = {
  HERBERT: 'Herbert',
  JESSIKA: 'Jéssika',
  ASSISTANT: 'Assistente',
}

export function isChatAuthor(value: unknown): value is ChatAuthor {
  return typeof value === 'string' && (CHAT_AUTHORS as readonly string[]).includes(value)
}
