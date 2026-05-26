# TaskFlow

TaskFlow is a MERN task manager that computes priority scores on the server from task importance and due date. The React frontend lists tasks by priority, supports filters, task creation, completion, deletion, and displays aggregate stats from MongoDB.

## Project Structure

- `backend/` - Express, Mongoose, MongoDB API served under `/bfhl/tasks`
- `frontend/` - Vite React single-page app

## Backend Setup

```bash
cd backend
npm install
```

Create `backend/.env`:

```bash
MONGODB_URI=your_mongodb_connection_string
PORT=5000
```

Run locally:

```bash
npm run dev
```

API routes:

- `POST /bfhl/tasks`
- `GET /bfhl/tasks?status=pending&minImportance=3`
- `GET /bfhl/tasks/stats`
- `PATCH /bfhl/tasks/:id`
- `DELETE /bfhl/tasks/:id`

## Frontend Setup

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```bash
VITE_API_URL=http://localhost:5000
```

For deployment, set `VITE_API_URL` to the deployed backend origin, for example:

```bash
VITE_API_URL=https://your-backend.onrender.com
```

Run locally:

```bash
npm run dev
```

Build:

```bash
npm run build
```

## Deployment

**Backend (Render / Railway / Fly.io)**

1. Create a MongoDB Atlas cluster and copy the connection string.
2. Deploy the `backend/` folder with start command `npm start`.
3. Set environment variables: `MONGODB_URI`, `PORT` (often provided by the host).

**Frontend (Vercel / Netlify / Render Static Site)**

1. Deploy the `frontend/` folder with build command `npm run build` and output directory `dist`.
2. Set `VITE_API_URL` to your deployed backend URL (no trailing slash), e.g. `https://taskflow-api.onrender.com`.

## Notes

- `priorityScore` is not stored in MongoDB. It is computed by a Mongoose virtual at read time and returned in task responses.
- Completed tasks always return `priorityScore: 0`.
- The stats endpoint uses MongoDB aggregation with `$facet`, `$group`, and `$cond`.
- Priority formula: `(importance * 10) + (100 / max(daysUntilDue, 1))`, rounded to 2 decimals.
