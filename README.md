# Bank Ledger API

A double-entry banking ledger built with **Node.js, Express 5 and MongoDB**. Users open accounts, receive funds from a treasury, and transfer money to each other. Every movement of money is an atomic, idempotent, auditable ledger transaction.

> Portfolio project. It implements the engineering controls a real ledger needs (atomicity, concurrency safety, idempotency, an append-only audit trail, hardened sessions), but it is not a licensed bank: there is no real KYC, and no real money moves.

## Highlights

- **Double-entry ledger.** Balances are never stored. They are derived from immutable `DEBIT`/`CREDIT` entries, and every transaction writes exactly one of each. A reconciliation endpoint verifies the invariants.
- **Atomic transfers.** The balance check, the transaction record and both ledger entries commit in one MongoDB transaction, or not at all.
- **No double spending.** Concurrent transfers from the same account are serialized through write conflicts on the account document. The test suite fires 5 parallel transfers of 30 at a balance of 100 and asserts that exactly 3 succeed.
- **Idempotent API.** Retrying a request with the same `idempotencyKey` returns the original result instead of moving money twice. Keys are scoped per user.
- **Integer money.** Amounts are integers in minor units (paise/cents), never floats.
- **Hardened sessions.** httpOnly + Secure + SameSite cookies, signed double-submit CSRF tokens, and server-side session revocation on logout.

## Security model

| Threat | Mitigation |
| --- | --- |
| **XSS stealing the session** | The JWT lives only in an `httpOnly` cookie. It is never returned in a response body and never accepted from headers, so JavaScript cannot read it. |
| **CSRF** | 1. `SameSite=Strict` cookies. 2. **Signed double-submit token**: a random secret in an httpOnly cookie, plus `HMAC(CSRF_SECRET, secret)` sent in the `X-CSRF-Token` header. An attacker can't read or compute the token. 3. Requests with an `Origin` outside the allowlist are rejected. |
| **Cookie tossing / fixation** | `__Host-` cookie prefix in production (Secure, `Path=/`, no `Domain`). The CSRF secret is rotated on login, register and logout. |
| **Session theft after logout** | Each JWT has a `jti`. Logout stores it in a TTL-indexed denylist that expires with the token. |
| **Brute force** | Rate limits: 10 failed auth attempts per 15 min per IP, 20 money movements per minute per user, 300 API requests per 15 min per IP. |
| **User enumeration** | Unknown emails and wrong passwords return the same error after the same bcrypt work. |
| **NoSQL injection / mass assignment** | Every body, param and query is parsed by a strict zod schema. Unknown fields are rejected, and every value is a typed primitive. |
| **IDOR** | Every account read and transfer source is filtered by the authenticated user's id. |
| **Information leaks** | Central error handler with generic 500s. Logs redact cookies and tokens. `Cache-Control: no-store` on all API responses. Helmet security headers. |
| **HTML injection in emails** | User-supplied values are HTML-escaped. |

## Funding model (how money enters the system)

On setup, each currency gets a **treasury account** owned by the system user. A system user credits a customer with `POST /api/transactions/system/initial-funds`, which must carry the `reference` of a verified external deposit (wire/UTR/cheque number). References are unique, so the same deposit can never be credited twice.

The treasury is the other side of every funding entry, so its balance is the negative of all money that has entered the ledger. The sum of all balances is always zero, the standard double-entry invariant.

## API

All amounts are **integers in minor units**: `150075` = ₹1,500.75.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | none | Liveness + DB status |
| GET | `/api/auth/csrf-token` | none | Get a CSRF token (call once on app load) |
| POST | `/api/auth/register` | none | `{ email, password, name }` |
| POST | `/api/auth/login` | none | `{ email, password }` |
| GET | `/api/auth/me` | user | Current user |
| POST | `/api/auth/logout` | none | Revokes the session |
| POST | `/api/accounts` | user | `{ currency? }`: `INR` (default), `USD`, `EUR` |
| GET | `/api/accounts` | user | Your accounts with balances |
| GET | `/api/accounts/balance/:accountId` | user | Balance of one of your accounts |
| GET | `/api/accounts/:accountId/transactions?limit&cursor` | user | Paginated statement, newest first |
| POST | `/api/transactions` | user | `{ fromAccount, toAccount, amount, idempotencyKey, description? }` |
| POST | `/api/transactions/system/initial-funds` | system | `{ toAccount, amount, idempotencyKey, reference, description? }` |
| GET | `/api/transactions/system/reconcile` | system | Ledger integrity report |
| PATCH | `/api/accounts/:accountId/status` | system | `{ status: "ACTIVE" \| "FROZEN" \| "CLOSED" }` |

Login, register and logout responses include a fresh `csrfToken`. Use it for subsequent requests.

### Calling the API from a frontend

```js
// once on load (and after login/register/logout, use the csrfToken they return)
const { csrfToken } = await fetch("/api/auth/csrf-token", { credentials: "include" }).then(r => r.json())

await fetch("/api/transactions", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
  body: JSON.stringify({ fromAccount, toAccount, amount: 50000, idempotencyKey: crypto.randomUUID() })
})
```

Keep the CSRF token in memory (not `localStorage`). Generate one `idempotencyKey` per user action and reuse it when retrying.

## Running locally

Requires Node 20+ and a MongoDB **replica set** (transactions need one). A free MongoDB Atlas cluster works.

```bash
npm install
cp .env.example .env          # fill in MONGO_URI, JWT_SECRET, CSRF_SECRET
npm run db:setup              # sync indexes + create system user & treasury accounts
npm run dev
```

```bash
npm test                      # spins up an in-memory MongoDB replica set
```

## Deploying

1. Set `NODE_ENV=production`, the secrets, `CLIENT_ORIGIN=https://your-frontend.example`, and `TRUST_PROXY=1` when behind a platform proxy (Render, Railway, Fly, Nginx).
2. Run `npm run db:setup` once against the production database.
3. Run with `npm start` or the included `Dockerfile` (non-root, with healthcheck).

**Serve the frontend and API from the same site.** For example, use a Vercel/Netlify rewrite from `https://app.example.com/api/*` to the API. Then `COOKIE_SAME_SITE=strict` works, and Safari and Chrome's third-party cookie blocking can't break login. If the frontend must live on a different site, set `COOKIE_SAME_SITE=none`; the CSRF token still protects you, but some browsers may block the cookie.

## Project structure

```
server.js                 startup, graceful shutdown
src/app.js                middleware pipeline
src/config/               env validation, cookies, logger, db, money constants
src/middleware/           auth, CSRF, rate limits, error handling
src/validators/           zod request schemas
src/services/             ledger (transfers), sessions, email, bootstrap
src/controllers/ routes/  HTTP layer
src/models/               user, account, transaction, ledger, revokedSession
scripts/setup-db.js       index sync + system user / treasury creation
test/                     integration tests (node:test + supertest)
```
