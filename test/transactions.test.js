const { describe, it, before, after, beforeEach } = require("node:test")
const assert = require("node:assert/strict")
const crypto = require("crypto")
const helpers = require("./helpers")

const transfer = (client, body) => client.post("/api/transactions", {
    idempotencyKey: crypto.randomUUID(),
    ...body
})

describe("accounts, funding & transfers", () => {
    before(helpers.startDatabase)
    after(helpers.stopDatabase)
    beforeEach(helpers.resetDatabase)

    it("creates accounts with a validated currency and lists them with balances", async () => {
        const alice = await helpers.registerClient()

        await helpers.openAccount(alice)
        await helpers.openAccount(alice, "USD")
        await alice.post("/api/accounts", { currency: "BTC" }).expect(400)

        const res = await alice.get("/api/accounts").expect(200)
        assert.deepEqual(res.body.accounts.map(account => [ account.currency, account.status, account.balance ]), [
            [ "INR", "ACTIVE", 0 ],
            [ "USD", "ACTIVE", 0 ]
        ])
    })

    it("only lets system users fund accounts, backed by a unique deposit reference", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const account = await helpers.openAccount(alice)

        await alice.post("/api/transactions/system/initial-funds", {
            toAccount: account, amount: 1000, idempotencyKey: crypto.randomUUID(), reference: "DEP-1"
        }).expect(403)

        await system.post("/api/transactions/system/initial-funds", {
            toAccount: account, amount: 1000, idempotencyKey: crypto.randomUUID(), reference: "DEP-1"
        }).expect(201)

        /* The same external deposit can never be credited twice */
        await system.post("/api/transactions/system/initial-funds", {
            toAccount: account, amount: 1000, idempotencyKey: crypto.randomUUID(), reference: "DEP-1"
        }).expect(409)

        assert.equal(await helpers.balanceOf(alice, account), 1000)
    })

    it("transfers money and records both sides in the ledger", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)
        await helpers.fund(system, aliceAccount, 10_000)

        const res = await transfer(alice, { fromAccount: aliceAccount, toAccount: bobAccount, amount: 2_550, description: "Rent" }).expect(201)
        assert.equal(res.body.transaction.status, "COMPLETED")

        assert.equal(await helpers.balanceOf(alice, aliceAccount), 7_450)
        assert.equal(await helpers.balanceOf(bob, bobAccount), 2_550)

        const statement = await bob.get(`/api/accounts/${bobAccount}/transactions`).expect(200)
        assert.equal(statement.body.entries.length, 1)
        assert.equal(statement.body.entries[ 0 ].type, "CREDIT")
        assert.equal(statement.body.entries[ 0 ].counterpartyAccount, aliceAccount)
        assert.equal(statement.body.entries[ 0 ].description, "Rent")
    })

    it("rejects invalid amounts", async () => {
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)

        for (const amount of [ 0, -100, 10.5, "100", 1e15 ]) {
            await transfer(alice, { fromAccount: aliceAccount, toAccount: bobAccount, amount }).expect(400)
        }
    })

    it("does not let a user move money out of someone else's account", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const mallory = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const malloryAccount = await helpers.openAccount(mallory)
        await helpers.fund(system, aliceAccount, 5_000)

        await transfer(mallory, { fromAccount: aliceAccount, toAccount: malloryAccount, amount: 5_000 }).expect(404)
        await mallory.get(`/api/accounts/balance/${aliceAccount}`).expect(404)
        await mallory.get(`/api/accounts/${aliceAccount}/transactions`).expect(404)

        assert.equal(await helpers.balanceOf(alice, aliceAccount), 5_000)
    })

    it("rejects insufficient funds, cross-currency and self transfers", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const inr = await helpers.openAccount(alice)
        const usd = await helpers.openAccount(alice, "USD")
        const inr2 = await helpers.openAccount(alice)
        await helpers.fund(system, inr, 1_000)

        await transfer(alice, { fromAccount: inr, toAccount: inr2, amount: 1_001 }).expect(422)
        await transfer(alice, { fromAccount: inr, toAccount: usd, amount: 100 }).expect(422)
        await transfer(alice, { fromAccount: inr, toAccount: inr, amount: 100 }).expect(422)
    })

    it("is idempotent: retrying a request never moves money twice", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)
        await helpers.fund(system, aliceAccount, 10_000)

        const body = { fromAccount: aliceAccount, toAccount: bobAccount, amount: 1_000, idempotencyKey: "retry-key-0001" }
        const first = await alice.post("/api/transactions", body).expect(201)
        const retry = await alice.post("/api/transactions", body).expect(200)
        assert.equal(retry.body.transaction._id, first.body.transaction._id)

        /* Reusing the key for a different request is an error, not a silent replay */
        await alice.post("/api/transactions", { ...body, amount: 2_000 }).expect(422)

        /* Keys are scoped per user: Bob reusing Alice's key neither collides nor sees her transaction */
        const bobAccount2 = await helpers.openAccount(bob)
        await helpers.fund(system, bobAccount, 500)
        const bobRes = await bob.post("/api/transactions", { fromAccount: bobAccount, toAccount: bobAccount2, amount: 100, idempotencyKey: "retry-key-0001" }).expect(201)
        assert.notEqual(bobRes.body.transaction._id, first.body.transaction._id)

        assert.equal(await helpers.balanceOf(alice, aliceAccount), 9_000)
    })

    it("prevents double spending under concurrent transfers", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)
        await helpers.fund(system, aliceAccount, 100)

        /* 5 transfers of 30 race against a balance of 100: exactly 3 may succeed */
        const results = await Promise.all(Array.from({ length: 5 }, () =>
            transfer(alice, { fromAccount: aliceAccount, toAccount: bobAccount, amount: 30 })
        ))

        const statuses = results.map(res => res.status).sort()
        assert.deepEqual(statuses, [ 201, 201, 201, 422, 422 ])
        assert.equal(await helpers.balanceOf(alice, aliceAccount), 10)
        assert.equal(await helpers.balanceOf(bob, bobAccount), 90)
    })

    it("lets system users freeze and close accounts", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)
        await helpers.fund(system, aliceAccount, 1_000)

        await alice.patch(`/api/accounts/${aliceAccount}/status`, { status: "FROZEN" }).expect(403)
        await system.patch(`/api/accounts/${aliceAccount}/status`, { status: "FROZEN" }).expect(200)
        await transfer(alice, { fromAccount: aliceAccount, toAccount: bobAccount, amount: 100 }).expect(422)

        /* Frozen accounts cannot receive money either */
        await transfer(bob, { fromAccount: bobAccount, toAccount: aliceAccount, amount: 1 }).expect(422)

        await system.patch(`/api/accounts/${aliceAccount}/status`, { status: "CLOSED" }).expect(422)
        await system.patch(`/api/accounts/${bobAccount}/status`, { status: "CLOSED" }).expect(200)
        await system.patch(`/api/accounts/${bobAccount}/status`, { status: "ACTIVE" }).expect(422)
    })

    it("keeps the ledger balanced", async () => {
        const system = await helpers.systemClient()
        const alice = await helpers.registerClient()
        const bob = await helpers.registerClient()
        const aliceAccount = await helpers.openAccount(alice)
        const bobAccount = await helpers.openAccount(bob)
        await helpers.fund(system, aliceAccount, 5_000)
        await transfer(alice, { fromAccount: aliceAccount, toAccount: bobAccount, amount: 1_234 }).expect(201)

        await alice.get("/api/transactions/system/reconcile").expect(403)
        const res = await system.get("/api/transactions/system/reconcile").expect(200)

        assert.equal(res.body.balanced, true)
        assert.equal(res.body.totalDebits, 6_234)
        assert.equal(res.body.totalCredits, 6_234)
        assert.deepEqual(res.body.unbalancedTransactions, [])
    })

    it("returns 400 instead of crashing on malformed ids", async () => {
        const alice = await helpers.registerClient()

        await alice.get("/api/accounts/balance/not-an-id").expect(400)
        await alice.get("/api/accounts/not-an-id/transactions").expect(400)
    })
})
