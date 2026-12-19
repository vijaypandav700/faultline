# FaultLine

FaultLine watches your services' health-check URLs, opens an incident when one goes down, and lists the deployments made just before the failure as **suspects**. It reports suspects, not proven causes.

## The problem

When a service fails, developers lose time searching commits and chat messages to find out what changed. FaultLine puts the failure and the recent deployments on one page.

## Features

- Login with two roles: **Admin** (manages services) and **Developer** (handles incidents)
- Service registration with URL safety checks (http/https only, private addresses blocked, no redirects followed)
- Health monitor: checks every 30 seconds, 5 second timeout, runs never overlap
- Three failures in a row mark a service down and open exactly one incident (database-enforced)
- Manual incidents, with a status flow: open, investigating, resolved (fix note required)
- Assign / claim, append-only timeline and notes
- Deployment records through an API call
- Suspect list: this service's deployments in the 60 minutes before the first failed check, newest first. Developers can mark the likely cause. Shows "No recent deployment found." when there are none
- Recovery detection: a note is added when the service is healthy again; a person still resolves the incident
- Dashboard: service counts, incident counts, last 24 hours, average resolution time
- Validation, clear 400/401/403/404/409 errors, loading, empty and error states in the UI

## Technologies

MongoDB, Express.js, React (Vite), Node.js. Mongoose, JWT, bcryptjs, zod, axios, react-router-dom. Tests: Jest and Supertest.

## Architecture

```
React (Vite) --REST + JWT--> Express API --Mongoose--> MongoDB
                                  |
                                  +-- monitor job --> service health URLs
```

```
faultline/
  server/src/   config, models, routes, controllers, services (monitor, suspects),
                middleware (auth, validate, errorHandler), utils, app.js, server.js, seed.js
  server/tests/ Jest + Supertest tests
  client/src/   api, components, context, pages
  demo-service/ small Express app with /health and /toggle, used to break things on purpose
```

`app.js` builds the Express app and `server.js` connects the database and starts listening, so tests can import `app` without opening a port. The monitor starts from `server.js`, so tests never start timers.

## Setup

Requirements: Node.js LTS, Git, and MongoDB (local install or Docker).

MongoDB with Docker:

```bash
docker run -d --name faultline-mongo --restart unless-stopped \
  -p 27017:27017 -v faultline-data:/data/db mongo:8
```

Install and configure:

```bash
git clone git@github.com:vijaypandav700/faultline.git
cd faultline

cd server
npm install
cp .env.example .env      # then set JWT_SECRET (for example: openssl rand -hex 32)
npm run seed              # creates the demo admin and developer

cd ../client
npm install
cp .env.example .env

cd ../demo-service
npm install
```

### Environment variables (`server/.env`)

| Variable                                  | Purpose                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `PORT`                                    | API port (5000)                                                          |
| `MONGO_URI`                               | MongoDB connection string                                                |
| `JWT_SECRET`                              | Secret for signing tokens (required)                                     |
| `ALLOW_LOCALHOST_HEALTH`                  | `true` lets health URLs point to localhost (needed for the demo service) |
| `MONITOR_INTERVAL_MS`                     | Check interval, default 30000                                            |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Demo admin created by `npm run seed`                                     |
| `SEED_DEV_EMAIL`, `SEED_DEV_PASSWORD`     | Demo developer created by `npm run seed`                                 |

`client/.env` has one variable: `VITE_API_URL=http://localhost:5000/api`.

## Run

Use three terminals:

```bash
cd server && npm run dev          # API on http://localhost:5000, monitor starts with it
cd client && npm run dev          # app on http://localhost:5173
cd demo-service && npm start      # demo service on http://localhost:4000
```

### Demo login

| Role      | Email                 | Password        |
| --------- | --------------------- | --------------- |
| Admin     | `admin@faultline.dev` | `Admin@12345`   |
| Developer | `dev@faultline.dev`   | `Developer@123` |

(Demo values only. Registering through the app always creates a developer.)

### Try the main workflow

1. Log in as admin, add a service: name `Demo API`, health URL `http://localhost:4000/health`.
2. Record a deployment:
   ```bash
   curl -X POST localhost:5000/api/services/<SERVICE_ID>/deployments \
     -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
     -d '{"commitSha":"a9f3c21","message":"reduce db pool size"}'
   ```
3. Break the demo service: `curl -X POST localhost:4000/toggle` (check `curl localhost:4000/status` first, the toggle flips the state).
4. After about 90 seconds an incident opens with the deployment listed as a suspect.
5. Assign it, investigate, mark the cause, add a note, toggle the demo back up, then resolve with a fix note.

## Tests

```bash
cd server
npm test
```

MongoDB must be running. Tests use a separate database, `faultline_test`, on the same MongoDB and never touch `faultline`. Covered: wrong password, missing token and wrong role, invalid input and ids, invalid status changes, two failures open nothing and the third opens exactly one incident, no duplicates on continued failure, recovery note, deployments outside the window or from another service are not suspects.

## Screenshots

![Login](docs/screenshots/login.png)
![Dashboard](docs/screenshots/dashboard-healthy.png)
![Services](docs/screenshots/services.png)
![Incident with suspects](docs/screenshots/incident-suspects.png)
![Dashboard with a down service](docs/screenshots/dashboard-down.png)

Demo video: https://drive.google.com/file/d/1zAjBrkGjpDYkUsJKOIEmz4DjVTm_Q5Bm/view?usp=drive_link

## AI development experience: Code0

I used the Code0 VS Code extension for five tasks. For each, I tested the code first or checked every claim against the code afterwards. Several suggestions were rejected. The full log is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

1. **Application understanding:** asked Code0 to explain how `app.js` and `server.js` work together. It was right about what each file does, but wrong about routes and about testing without a database.
2. **Schema design:** asked it to review the incident model. I proved the one-active-incident-per-service index with a script, added two indexes and a hook that keeps `active` in sync with `status`, and rejected its `firstFailedAt` warning.
3. **Monitor review:** most of its findings did not apply to the code (a "stuck" flag, races, timer drift). One was real: errors inside a check were silently swallowed, so I added logging and tested it.
4. **Error handling refactor:** curl tests showed that a numeric and a 500-character commit SHA were accepted. I fixed it with a zod schema and middleware, added error-handler branches, and took one suggestion (a model `maxlength`).
5. **Writing tests:** asked which monitor cases were untested. I added tests for recovery, a manual incident already open, and failure types. While running the suite, all tests failed with a driver error that only happened inside Jest. I confirmed plain Node connected fine, then fixed it by downgrading Mongoose 9 to 8.

Tasks 1 to 5 used Code0's Chat with a free OpenRouter model. As an extra, I shared this repository from the Code0 panel and opened its Functions and Graph views. They matched the code for the route, controller and client page flow, but they were not fully accurate, for example in how `app.js` was drawn, and some features were unnamed. I did not use the Tasks view.

## Known limitations

- Single monitor process: no worker or queue; two server copies would both monitor
- Suspects are time-based only (a deployment in the window is a suspect, not a proven cause)
- No alerts (email or Slack), no Docker or Kubernetes integration, no AI root-cause analysis
- No concurrency cap on health checks (all services are checked in parallel)
- Health URLs are checked by their literal host: a public hostname that resolves to a private IP is not caught
- Token is stored in `localStorage` (readable by scripts on the page); an httpOnly cookie would be safer
- Admins cannot assign other users from the UI (the API supports it)
- Concurrent edits to one incident: the last save wins
- Manual incidents do not get suspect lists
- Optional features not built: GitHub commit lookup, similar past incidents, charts
