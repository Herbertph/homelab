'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { EmptyState, TaskCard } from '@/components/task-card'
import type { Task } from '@/lib/types'

interface TaskListProps {
  tasks: Task[]
  emptyMessage: string
}

export function TaskList({ tasks, emptyMessage }: TaskListProps) {
  if (tasks.length === 0) return <EmptyState message={emptyMessage} />

  return (
    <ul className="space-y-3.5">
      <AnimatePresence initial={false}>
        {tasks.map((task) => (
          <motion.li
            key={task.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
          >
            <TaskCard task={task} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

export function ListSkeleton() {
  return (
    <div className="space-y-3.5" aria-hidden>
      {[0, 1, 2].map((index) => (
        <div key={index} className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </div>
  )
}
