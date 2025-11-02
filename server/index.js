import express from 'express'
import cors from 'cors'
import { ApolloServer } from 'apollo-server-express'
import { makeExecutableSchema } from '@graphql-tools/schema'
import { PubSub } from 'graphql-subscriptions'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import { SubscriptionServer } from 'subscriptions-transport-ws'
import { execute, subscribe } from 'graphql'

const pubsub = new PubSub()
const TASK_UPDATED = 'TASK_UPDATED'

// In-memory store for demo
const tasks = new Map()
let idCounter = 1

const typeDefs = /* GraphQL */ `
  enum Status { TODO DOING DONE }

  type Task {
    id: ID!
    title: String!
    x: Float!
    y: Float!
    status: Status!
    rank: Int!
    label: String
    color: String
    assignee: String
    dueDate: String
    boardId: String
  }

  type Query {
    tasks(boardId: String): [Task!]!
  }

  type Mutation {
    createTask(title: String!, boardId: String): Task!
    updateTaskPosition(id: ID!, x: Float!, y: Float!): Task!
    updateTaskStatus(id: ID!, status: Status!): Task!
    updateTaskRank(id: ID!, rank: Int!): Task!
    updateTaskMeta(id: ID!, label: String, color: String, assignee: String, dueDate: String): Task!
    deleteTask(id: ID!): ID!
  }

  type Subscription {
    taskUpdated: Task!
  }
`

const resolvers = {
  Query: {
    tasks: (_, { boardId }) => {
      const list = Array.from(tasks.values())
      const filtered = boardId ? list.filter((t) => t.boardId === boardId) : list
      return filtered.sort((a, b) => a.rank - b.rank)
    },
  },
  Mutation: {
    createTask: (_, { title, boardId }) => {
      const task = {
        id: String(idCounter++),
        title,
        x: 20,
        y: 20,
        status: 'TODO',
        rank: tasks.size + 1,
        label: null,
        color: null,
        assignee: null,
        dueDate: null,
        boardId: boardId || 'main',
      }
      tasks.set(task.id, task)
      pubsub.publish(TASK_UPDATED, { taskUpdated: task })
      return task
    },
    updateTaskPosition: (_, { id, x, y }) => {
      const current = tasks.get(id)
      if (!current) throw new Error('Task not found')
      const updated = { ...current, x, y }
      tasks.set(id, updated)
      pubsub.publish(TASK_UPDATED, { taskUpdated: updated })
      return updated
    },
    updateTaskStatus: (_, { id, status }) => {
      const current = tasks.get(id)
      if (!current) throw new Error('Task not found')
      const updated = { ...current, status }
      tasks.set(id, updated)
      pubsub.publish(TASK_UPDATED, { taskUpdated: updated })
      return updated
    },
    updateTaskRank: (_, { id, rank }) => {
      const current = tasks.get(id)
      if (!current) throw new Error('Task not found')
      const updated = { ...current, rank }
      tasks.set(id, updated)
      pubsub.publish(TASK_UPDATED, { taskUpdated: updated })
      return updated
    },
    updateTaskMeta: (_, { id, label, color, assignee, dueDate }) => {
      const current = tasks.get(id)
      if (!current) throw new Error('Task not found')
      const updated = { ...current, label: label ?? current.label, color: color ?? current.color, assignee: assignee ?? current.assignee, dueDate: dueDate ?? current.dueDate }
      tasks.set(id, updated)
      pubsub.publish(TASK_UPDATED, { taskUpdated: updated })
      return updated
    },
    deleteTask: (_, { id }) => {
      const existed = tasks.get(id)
      if (!existed) throw new Error('Task not found')
      tasks.delete(id)
      // No subscription publish needed; clients will update cache after mutation
      return id
    },
  },
  Subscription: {
    taskUpdated: {
      subscribe: () => pubsub.asyncIterator([TASK_UPDATED]),
    },
  },
}

async function start() {
  const app = express()
  app.use(cors())

  const schema = makeExecutableSchema({ typeDefs, resolvers })

  const apolloServer = new ApolloServer({ schema })
  await apolloServer.start()
  apolloServer.applyMiddleware({ app, path: '/graphql' })

  const httpServer = createServer(app)

  SubscriptionServer.create(
    { schema, execute, subscribe },
    { server: httpServer, path: '/graphql' }
  )

  const PORT = process.env.PORT || 4000
  httpServer.listen(PORT, () => {
    console.log(`GraphQL server running at http://localhost:${PORT}/graphql`)
  })
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
