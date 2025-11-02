import { useState } from 'react'
import { gql } from '@apollo/client'
import { useMutation, useQuery, useSubscription } from '@apollo/client/react'

type Status = 'TODO' | 'DOING' | 'DONE'
type Task = {
  id: string
  title: string
  x: number
  y: number
  status: Status
  rank: number
  label?: string | null
  color?: string | null
  assignee?: string | null
  dueDate?: string | null
  boardId?: string | null
}

const TASKS_QUERY = gql`
  query Tasks($boardId: String) {
    tasks(boardId: $boardId) { id title x y status rank label color assignee dueDate boardId }
  }
`

const CREATE_TASK_MUTATION = gql`
  mutation CreateTask($title: String!, $boardId: String) {
    createTask(title: $title, boardId: $boardId) { id title x y status rank label color assignee dueDate boardId }
  }
`



const UPDATE_TASK_STATUS_MUTATION = gql`
  mutation UpdateTaskStatus($id: ID!, $status: Status!) {
    updateTaskStatus(id: $id, status: $status) { id status rank }
  }
`

const UPDATE_TASK_RANK_MUTATION = gql`
  mutation UpdateTaskRank($id: ID!, $rank: Int!) {
    updateTaskRank(id: $id, rank: $rank) { id status rank }
  }
`

const UPDATE_TASK_META_MUTATION = gql`
  mutation UpdateTaskMeta($id: ID!, $label: String, $color: String, $assignee: String, $dueDate: String) {
    updateTaskMeta(id: $id, label: $label, color: $color, assignee: $assignee, dueDate: $dueDate) { id label color assignee dueDate }
  }
`

const DELETE_TASK_MUTATION = gql`
  mutation DeleteTask($id: ID!) {
    deleteTask(id: $id)
  }
`

const TASK_UPDATED_SUBSCRIPTION = gql`
  subscription TaskUpdated {
    taskUpdated { id title x y status rank label color assignee dueDate boardId }
  }
`

function App() {
  const boardId = 'main'
  const { data } = useQuery<{ tasks: Task[] }>(TASKS_QUERY, { variables: { boardId } })
  const [query, setQuery] = useState('')
  const [createTask] = useMutation<{ createTask: Task }, { title: string; boardId?: string }>(CREATE_TASK_MUTATION, {
    update: (cache, { data }) => {
      const created = data?.createTask
      if (!created) return
      const cached =
        cache.readQuery<{ tasks: Task[] }>({ query: TASKS_QUERY, variables: { boardId } }) ??
        { tasks: [] as Task[] }
      cache.writeQuery({ query: TASKS_QUERY, variables: { boardId }, data: { tasks: [...cached.tasks, created] } })
    },
  })
  useSubscription<{ taskUpdated: Task }>(TASK_UPDATED_SUBSCRIPTION, {
    onData: ({ client, data }) => {
      const updated = data.data?.taskUpdated
      if (!updated) return
      const cached =
        client.readQuery<{ tasks: Task[] }>({ query: TASKS_QUERY, variables: { boardId } }) ??
        { tasks: [] as Task[] }
      const tasks: Task[] = cached.tasks
      const i = tasks.findIndex((t: Task) => t.id === updated.id)
      const next: Task[] =
        i === -1 ? [...tasks, updated] : tasks.map((t: Task) => (t.id === updated.id ? updated : t))
      client.writeQuery({ query: TASKS_QUERY, variables: { boardId }, data: { tasks: next } })
    },
  })

  const tasks: Task[] = (data?.tasks ?? [])
    .filter(t => {
      const q = query.toLowerCase()
      if (!q) return true
      return (
        t.title.toLowerCase().includes(q) ||
        (t.label ?? '').toLowerCase().includes(q) ||
        (t.assignee ?? '').toLowerCase().includes(q)
      )
    })
    .sort((a, b) => a.rank - b.rank)

  const handleAdd = async () => {
    const title = prompt('Task title')
    if (!title) return
    await createTask({ variables: { title, boardId } })
  }

  return (
    <div className="h-full p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">CollabBoard</h1>
        <div className="flex items-center gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, label, assignee"
            className="px-3 py-2 rounded border w-64"
          />
          <button className="px-3 py-2 rounded bg-blue-600 text-white" onClick={handleAdd}>Add Task</button>
          <button className="px-3 py-2 rounded border" onClick={() => exportJSON(tasks)}>Export JSON</button>
          <button className="px-3 py-2 rounded border" onClick={() => exportCSV(tasks)}>Export CSV</button>
        </div>
      </div>
      <Columns tasks={tasks} boardId={boardId} />
    </div>
  )
}

function Columns({ tasks, boardId }: { tasks: Task[]; boardId: string }) {
  const groups: Record<Status, Task[]> = {
    TODO: tasks.filter(t => t.status === 'TODO'),
    DOING: tasks.filter(t => t.status === 'DOING'),
    DONE: tasks.filter(t => t.status === 'DONE'),
  }

  const [updateStatus] = useMutation<{ updateTaskStatus: Pick<Task, 'id'|'status'|'rank'> }, { id: string; status: Status }>(UPDATE_TASK_STATUS_MUTATION)
  const [updateRank] = useMutation<{ updateTaskRank: Pick<Task, 'id'|'status'|'rank'> }, { id: string; rank: number }>(UPDATE_TASK_RANK_MUTATION)
  const [updateMeta] = useMutation<{ updateTaskMeta: Pick<Task, 'id'|'label'|'color'|'assignee'|'dueDate'> }, { id: string; label?: string; color?: string; assignee?: string; dueDate?: string }>(UPDATE_TASK_META_MUTATION)
  const [deleteTask] = useMutation<{ deleteTask: string }, { id: string }>(DELETE_TASK_MUTATION, {
    update(cache, { data }) {
      const deletedId = data?.deleteTask
      if (!deletedId) return
      const existing = cache.readQuery<{ tasks: Task[] }>({ query: TASKS_QUERY, variables: { boardId } })
      if (!existing) return
      cache.writeQuery({
        query: TASKS_QUERY,
        variables: { boardId },
        data: { tasks: existing.tasks.filter(t => t.id !== deletedId) },
      })
    },
  })

  const move = async (id: string, dir: -1 | 1, current: Status) => {
    const order: Status[] = ['TODO', 'DOING', 'DONE']
    const idx = order.indexOf(current)
    const next = order[Math.min(order.length - 1, Math.max(0, idx + dir))]
    if (next !== current) await updateStatus({ variables: { id, status: next } })
  }

  const bump = async (id: string, delta: number, rank: number) => {
    await updateRank({ variables: { id, rank: Math.max(1, rank + delta) } })
  }

  const setLabelColor = async (id: string) => {
    const label = prompt('Label (optional)') || undefined
    const color = prompt('Color (e.g., #fde68a or slate-200)') || undefined
    await updateMeta({ variables: { id, label, color } })
  }

  const setAssigneeDue = async (id: string) => {
    const assignee = prompt('Assignee (optional)') || undefined
    const dueDate = prompt('Due date (YYYY-MM-DD, optional)') || undefined
    await updateMeta({ variables: { id, assignee, dueDate } })
  }

  return (
    <div className="grid grid-cols-3 gap-4 h-[80vh]">
      {(['TODO','DOING','DONE'] as Status[]).map((col) => (
        <div key={col} className="rounded border border-slate-200 bg-slate-50 p-3 overflow-auto">
          <div className="font-semibold mb-2">{col}</div>
          {groups[col].length === 0 && (
            <div className="text-slate-500">No tasks in {col}</div>
          )}
          <div className="space-y-2">
            {groups[col].map((t) => {
              const bg = t.status === 'TODO' ? 'bg-yellow-100' : t.status === 'DOING' ? 'bg-violet-100' : 'bg-green-100'
              return (
              <div key={t.id} className={`rounded border border-slate-200 ${bg} text-slate-900 shadow-sm p-3`}>
                <div className="flex items-center justify-between">
                  <div className="font-medium">{t.title}</div>
                  <div className="flex gap-2">
                    <button className="px-2 py-1 text-xs border rounded" onClick={() => move(t.id, -1, t.status)}>◀</button>
                    <button className="px-2 py-1 text-xs border rounded" onClick={() => move(t.id, 1, t.status)}>▶</button>
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-600 flex gap-3 items-center">
                  <span>Rank: {t.rank}</span>
                  <button className="px-2 py-1 text-xs border rounded" onClick={() => bump(t.id, -1, t.rank)}>Up</button>
                  <button className="px-2 py-1 text-xs border rounded" onClick={() => bump(t.id, 1, t.rank)}>Down</button>
                </div>
                <div className="mt-2 text-xs flex gap-2 items-center">
                  {t.label && (<span className="px-2 py-1 rounded bg-yellow-100">{t.label}</span>)}
                  {t.assignee && (<span className="px-2 py-1 rounded bg-slate-100">@{t.assignee}</span>)}
                  {t.dueDate && (<span className="px-2 py-1 rounded bg-red-100">Due {t.dueDate}</span>)}
                </div>
                <div className="mt-2 flex gap-2">
                  <button className="px-2 py-1 text-xs border rounded" onClick={() => setLabelColor(t.id)}>Label/Color</button>
                  <button className="px-2 py-1 text-xs border rounded" onClick={() => setAssigneeDue(t.id)}>Assign/Due</button>
                  <button
                    className="px-2 py-1 text-xs rounded bg-red-500 text-white"
                    onClick={() =>
                      deleteTask({
                        variables: { id: t.id },
                        optimisticResponse: { deleteTask: t.id },
                        refetchQueries: [{ query: TASKS_QUERY, variables: { boardId } }],
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </div>
            )})}
          </div>
        </div>
      ))}
    </div>
  )
}

function exportJSON(tasks: Task[]) {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(tasks, null, 2))
  const a = document.createElement('a')
  a.href = dataStr
  a.download = 'tasks.json'
  a.click()
}

function exportCSV(tasks: Task[]) {
  const headers = ['id','title','status','rank','label','color','assignee','dueDate','boardId']
  const rows = tasks.map(t => [t.id,t.title,t.status,t.rank,t.label??'',t.color??'',t.assignee??'',t.dueDate??'',t.boardId??''])
  const csv = [headers.join(','), ...rows.map(r => r.map(v => String(v).replace(/"/g,'""')).join(','))].join('\n')
  const dataStr = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
  const a = document.createElement('a')
  a.href = dataStr
  a.download = 'tasks.csv'
  a.click()
}

export default App
