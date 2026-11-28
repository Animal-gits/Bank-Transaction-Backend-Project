/**
 * - Test harness: an in-memory MongoDB replica set (transactions need one)
 *   and a supertest agent that keeps cookies like a browser would.
 */
process.env.NODE_ENV = "test"
process.env.JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters"
process.env.CSRF_SECRET = "test-csrf-secret-that-is-at-least-32-characters"
process.env.CLIENT_ORIGIN = "http://localhost:5173"
process.env.MONGO_URI = "mongodb://placeholder"

const crypto = require("crypto")
const mongoose = require("mongoose")
const request = require("supertest")
const { MongoMemoryReplSet } = require("mongodb-memory-server")
const app = require("../src/app")
const { ensureSystemUserAndTreasury } = require("../src/services/bootstrap.service")

let replSet

async function startDatabase() {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } })
    await mongoose.connect(replSet.getUri())
    await Promise.all(Object.values(mongoose.models).map(model => model.syncIndexes()))
}

async function stopDatabase() {
    await mongoose.disconnect()
    await replSet?.stop()
}

async function resetDatabase() {
    await Promise.all(Object.values(mongoose.connection.collections).map(collection => collection.deleteMany({})))
}

/**
 * - A logged-out browser: holds cookies and the current CSRF token
 */
async function createClient() {
    const agent = request.agent(app)
    const res = await agent.get("/api/auth/csrf-token").expect(200)

    const client = {
        agent,
        csrfToken: res.body.csrfToken,
        get: (url) => agent.get(url),
        post: (url, body) => agent.post(url).set("X-CSRF-Token", client.csrfToken).send(body),
        patch: (url, body) => agent.patch(url).set("X-CSRF-Token", client.csrfToken).send(body)
    }

    return client
}

let userCounter = 0

async function registerClient(overrides = {}) {
    const client = await createClient()
    userCounter += 1

    const credentials = {
        email: `user${userCounter}@example.com`,
        password: "Password123",
        name: `User ${userCounter}`,
        ...overrides
    }

    const res = await client.post("/api/auth/register", credentials).expect(201)
    client.csrfToken = res.body.csrfToken
    client.user = res.body.user
    client.credentials = credentials
    client.sessionCookie = res.headers[ "set-cookie" ].find(cookie => cookie.startsWith("session=")).split(";")[ 0 ]

    return client
}

async function systemClient() {
    const credentials = { email: "treasury@example.com", password: "SystemPassword123", name: "Treasury" }
    await ensureSystemUserAndTreasury(credentials)

    const client = await createClient()
    const res = await client.post("/api/auth/login", { email: credentials.email, password: credentials.password }).expect(200)
    client.csrfToken = res.body.csrfToken
    client.user = res.body.user

    return client
}

async function openAccount(client, currency) {
    const res = await client.post("/api/accounts", currency ? { currency } : {}).expect(201)
    return res.body.account._id
}

async function fund(system, toAccount, amount) {
    return await system.post("/api/transactions/system/initial-funds", {
        toAccount,
        amount,
        idempotencyKey: crypto.randomUUID(),
        reference: `DEP-${crypto.randomUUID()}`
    }).expect(201)
}

async function balanceOf(client, accountId) {
    const res = await client.get(`/api/accounts/balance/${accountId}`).expect(200)
    return res.body.balance
}

module.exports = {
    app,
    startDatabase,
    stopDatabase,
    resetDatabase,
    createClient,
    registerClient,
    systemClient,
    openAccount,
    fund,
    balanceOf
}
