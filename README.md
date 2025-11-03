# CollabBoard

A collaborative task management web application designed for software engineering students to track their tasks and collaborate effectively in teams.

## About

This web app was created for students taking software engineering courses to manage their tasks and collaborate in teams effectively. It provides a simplified alternative to JIRA, helping students understand project management concepts without the complexity. Students can collaborate, brainstorm, and track their progress using this intuitive platform, gaining valuable experience with team-based development workflows.

## Technology Stack

**Frontend:**
- React 19 + TypeScript
- Vite (build tool)
- Tailwind CSS (styling)
- Apollo Client (GraphQL client)

**Backend:**
- Node.js + Express
- Apollo Server (GraphQL API)
- GraphQL Subscriptions (real-time updates)

**Features:**
- Real-time collaboration via GraphQL subscriptions
- Drag-and-drop task management
- Team-based task assignment and tracking

## Run

- `server/`: `npm start` → `http://localhost:4000/graphql`
- `client/`: `npm run dev` → `http://localhost:5173/`

## Features

- **Kanban Board**: TODO / DOING / DONE columns
- **Task Management**: Create, edit, and delete tasks
- **Task Movement**: Move tasks between columns (left/right)
- **Priority Ranking**: Rank tasks up/down within columns
- **Labeling**: Add colored labels for categorization
- **Assignment**: Assign tasks to team members with due dates
- **Search**: Find tasks by title, label, or assignee
- **Export**: Download tasks as JSON or CSV
- **Real-time Updates**: See changes instantly across all team members

## Screenshots

### Creating New Tasks
![Create Task](./client/Asset/CreateTask.png)
*Add new tasks with title, description, and initial assignment*

### TODO Column - Pending Tasks
![TODO Tasks](./client/Asset/TodoTask.png)
*View all pending tasks that need to be started*

### DOING Column - In Progress
![DOING Tasks](./client/Asset/DoingTask.png)
*Track tasks currently being worked on by team members*

### DONE Column - Completed Tasks
![DONE Tasks](./client/Asset/DoneTask%20.png)
*See all completed tasks and team progress*

### Task Labeling and Categorization
![Label and Color Tasks](./client/Asset/ChangeLableTask.png)
*Organize tasks with colored labels for better categorization*

### Export Functionality
![Export Tasks](./client/Asset/ExportTask.png)
*Export task data as JSON or CSV for reporting and analysis*

### Task Deletion
![Delete Tasks](./client/Asset/DeleteTask.png)
*Remove completed or unnecessary tasks from the board*
