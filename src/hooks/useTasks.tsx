'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { requestJson, type RequestResult } from '@/lib/client'
import type { Assignee, Category, Priority, Profile, RecurrenceRule, Task } from '@/lib/types'

export const POLL_INTERVAL_MS = 5000

export interface TaskPayload {
  title: string
  description: string | null
  category: Category
  priority: Priority
  assignedTo: Assignee
  isRecurring: boolean
  recurrenceRule: RecurrenceRule | null
  nextDueDate: string | null
}

export type MutationResult<T> = RequestResult<T>

export interface CompleteResult {
  task: Task
  next: Task | null
}

interface TasksContextValue {
  tasks: Task[]
  loading: boolean
  refresh: () => Promise<void>
  createTask: (payload: TaskPayload) => Promise<MutationResult<Task>>
  updateTask: (id: string, payload: TaskPayload) => Promise<MutationResult<Task>>
  deleteTask: (id: string) => Promise<MutationResult<null>>
  claimTask: (id: string, profile: Profile) => Promise<MutationResult<Task>>
  completeTask: (id: string, profile: Profile) => Promise<MutationResult<CompleteResult>>
}

const TasksContext = createContext<TasksContextValue | null>(null)

export function TasksProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/tasks', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as { tasks: Task[] }
      setTasks(payload.tasks)
    } catch {
      // Network hiccup: keep the last known list and try again on the next tick.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, POLL_INTERVAL_MS)

    const onFocus = () => void refresh()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refresh])

  const createTask = useCallback(
    async (payload: TaskPayload) => {
      const result = await requestJson<{ task: Task }>('/api/tasks', 'POST', payload)
      if (result.ok) await refresh()
      return result.ok ? { ok: true as const, data: result.data.task } : result
    },
    [refresh],
  )

  const updateTask = useCallback(
    async (id: string, payload: TaskPayload) => {
      const result = await requestJson<{ task: Task }>(`/api/tasks/${id}`, 'PATCH', payload)
      if (result.ok) await refresh()
      return result.ok ? { ok: true as const, data: result.data.task } : result
    },
    [refresh],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      const result = await requestJson<null>(`/api/tasks/${id}`, 'DELETE')
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const claimTask = useCallback(
    async (id: string, profile: Profile) => {
      const result = await requestJson<{ task: Task }>(`/api/tasks/${id}/claim`, 'POST', { profile })
      if (result.ok) await refresh()
      return result.ok ? { ok: true as const, data: result.data.task } : result
    },
    [refresh],
  )

  const completeTask = useCallback(
    async (id: string, profile: Profile) => {
      const result = await requestJson<CompleteResult>(`/api/tasks/${id}/complete`, 'POST', { profile })
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const value = useMemo(
    () => ({ tasks, loading, refresh, createTask, updateTask, deleteTask, claimTask, completeTask }),
    [tasks, loading, refresh, createTask, updateTask, deleteTask, claimTask, completeTask],
  )

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext)
  if (!context) throw new Error('useTasks must be used inside TasksProvider')
  return context
}
