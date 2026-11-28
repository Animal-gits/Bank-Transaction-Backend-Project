const { describe, it, before, after, beforeEach } = require("node:test")
const assert = require("node:assert/strict")
const request = require("supertest")
const helpers = require("./helpers")

describe("auth & cookie security", () => {
    before(helpers.startDatabase)
    after(helpers.stopDatabase)
    beforeEach(helpers.resetDatabase)

    it("sets hardened session cookies and never exposes the JWT in the body", async () => {
        const client = await helpers.createClient()
        const res = await client.post("/api/auth/register", {
            email: "alice@example.com",
            password: "Password123",
            name: "Alice"
        }).expect(201)

        assert.equal(res.body.token, undefined)
        assert.equal(res.body.user.email, "alice@example.com")
        assert.equal(res.body.user.password, undefined)
        assert.ok(res.body.csrfToken)

        const cookies = res.headers[ "set-cookie" ]
        const session = cookies.find(cookie => cookie.startsWith("session="))
        assert.match(session, /HttpOnly/)
        assert.match(session, /SameSite=Strict/)
        assert.match(session, /Path=\//)
        assert.ok(cookies.find(cookie => cookie.startsWith("csrf=")).includes("HttpOnly"))
    })

    it("rejects state-changing requests without a valid CSRF token", async () => {
        const body = { email: "bob@example.com", password: "Password123", name: "Bob" }

        await request(helpers.app).post("/api/auth/register").send(body).expect(403)

        const client = await helpers.createClient()
        await client.agent.post("/api/auth/register").send(body).expect(403)
        await client.agent.post("/api/auth/register").set("X-CSRF-Token", "forged").send(body).expect(403)

        /* A token from a different browser (different secret cookie) does not work either */
        const other = await helpers.createClient()
        await client.agent.post("/api/auth/register").set("X-CSRF-Token", other.csrfToken).send(body).expect(403)

        await client.post("/api/auth/register", body).expect(201)
    })

    it("rejects requests from origins that are not allowlisted", async () => {
        const client = await helpers.createClient()

        await client.agent.post("/api/auth/login")
            .set("Origin", "https://evil.example")
            .set("X-CSRF-Token", client.csrfToken)
            .send({ email: "x@example.com", password: "whatever1" })
            .expect(403)
    })

    it("rotates the CSRF token on login so pre-login tokens stop working", async () => {
        const registered = await helpers.registerClient()
        const client = await helpers.createClient()
        const preLoginToken = client.csrfToken

        const res = await client.post("/api/auth/login", {
            email: registered.credentials.email,
            password: registered.credentials.password
        }).expect(200)

        assert.notEqual(res.body.csrfToken, preLoginToken)
        await client.agent.post("/api/accounts").set("X-CSRF-Token", preLoginToken).send({}).expect(403)
        await client.agent.post("/api/accounts").set("X-CSRF-Token", res.body.csrfToken).send({}).expect(201)
    })

    it("returns the same error for unknown email and wrong password", async () => {
        const registered = await helpers.registerClient()
        const client = await helpers.createClient()

        const wrongPassword = await client.post("/api/auth/login", { email: registered.credentials.email, password: "Wrong12345" }).expect(401)
        const unknownEmail = await client.post("/api/auth/login", { email: "nobody@example.com", password: "Wrong12345" }).expect(401)

        assert.equal(wrongPassword.body.message, unknownEmail.body.message)
    })

    it("validates input and blocks NoSQL operator injection", async () => {
        const client = await helpers.createClient()

        await client.post("/api/auth/login", { email: { $gt: "" }, password: { $gt: "" } }).expect(400)
        await client.post("/api/auth/register", { email: "weak@example.com", password: "short", name: "Weak" }).expect(400)
        await client.post("/api/auth/register", { email: "admin@example.com", password: "Password123", name: "Admin", systemUser: true }).expect(400)
    })

    it("revokes the session server-side on logout", async () => {
        const client = await helpers.registerClient()
        await client.get("/api/auth/me").expect(200)

        const res = await client.post("/api/auth/logout").expect(200)
        client.csrfToken = res.body.csrfToken

        await client.get("/api/auth/me").expect(401)

        /* Replaying the old cookie after logout is rejected too */
        await request(helpers.app).get("/api/auth/me").set("Cookie", client.sessionCookie).expect(401)
    })

    it("does not accept bearer tokens or tampered cookies", async () => {
        await request(helpers.app).get("/api/auth/me").set("Authorization", "Bearer anything").expect(401)
        await request(helpers.app).get("/api/auth/me").set("Cookie", "session=not-a-jwt").expect(401)
    })

    it("sends security headers and disables caching on API responses", async () => {
        const res = await request(helpers.app).get("/api/auth/csrf-token").expect(200)

        assert.equal(res.headers[ "cache-control" ], "no-store")
        assert.equal(res.headers[ "x-content-type-options" ], "nosniff")
        assert.ok(res.headers[ "content-security-policy" ])
        assert.equal(res.headers[ "x-powered-by" ], undefined)
    })
})
