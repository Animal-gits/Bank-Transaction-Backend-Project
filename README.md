# Bank Transaction Backend Project

A full-stack bank ledger application for account registration, authentication, balance tracking, transfers, and system-funded initial deposits. The React frontend consumes an Express/MongoDB API; MongoDB sessions and transaction models are used to keep ledger entries and account movements consistent.

## Stack

- **Languages:** JavaScript, JSX, SCSS
- **Framework / runtime:** React 19 + Vite 8 frontend; Node.js + Express 5 backend
- **Notable libraries:** Mongoose, JSON Web Tokens, bcryptjs, Nodemailer, Axios, React Router

## Repository structure

```text
BE/
  src/
    config/        MongoDB connection setup
    controllers/   Authentication, accounts, and transactions
    middleware/    JWT authentication and system-user authorization
    models/        Users, accounts, transactions, ledger entries, and token blacklist
    routes/        REST API route definitions
    services/      Gmail-backed email notifications
  server.js        Backend startup and database connection
  package.json     Backend dependencies and scripts

FE/
  src/
    features/
      auth/        Login, registration, and auth context
      accounts/    Account context and dashboard
      transactions/ Transfer and funding screens
    components/    Shared UI such as the navigation bar
    app.routes.jsx Protected React Router routes
  vite.config.js   Vite development configuration
```

The backend is split into routes, controllers, middleware, models, and services. `server.js` loads `BE/src/app.js`, which exposes the auth, account, and transaction APIs. Protected routes validate JWT cookies or bearer tokens through `auth.middleware.js`. The transaction controller checks balances and writes transaction plus debit/credit ledger records inside MongoDB sessions.

The React application uses `main.jsx` and `App.jsx` to mount providers for authentication, accounts, and transactions. `app.routes.jsx` defines login, registration, dashboard, transfer, and add-funds screens.

## API overview

- `POST /api/auth/register` — Register a user.
- `POST /api/auth/login` — Authenticate and set the JWT cookie.
- `POST /api/auth/logout` — Blacklist the current token and clear the cookie.
- `GET /api/auth/get-me` — Fetch the authenticated user's details.
- `POST /api/accounts` — Create an account for the authenticated user.
- `GET /api/accounts` — List the user's accounts.
- `GET /api/accounts/balance/:accountId` — Calculate an account balance from ledger entries.
- `POST /api/transactions` — Create a transfer between accounts.
- `POST /api/transactions/system/initial-funds` — Add funds from the system account.

## Run the backend

```bash
cd BE
cp .env.example .env
npm install
npm run dev
```

The API listens on port `3000`. Configure these values in `BE/.env/.env`:

- `NODE_ENV`
- `MONGO_URI`
- `JWT_SECRET`
- `EMAIL_USER`
- `CLIENT_ID`
- `CLIENT_SECRET`
- `REFRESH_TOKEN`

## Run the frontend

```bash
cd FE
npm install
npm run dev
```

Vite serves the React application at the address printed in the terminal, typically `http://localhost:5173`.

```bash
npm run build
npm run preview
```
