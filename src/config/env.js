require("dotenv").config({ quiet: true })
const { z } = require("zod")

/**
 * - Environment configuration
 * - Validated once at startup so the app fails fast with a clear message
 *   instead of crashing later on a missing secret.
 */
const envSchema = z.object({
    NODE_ENV: z.enum([ "development", "production", "test" ]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    MONGO_URI: z.string().min(1, "MONGO_URI is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters"),
    CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
    SESSION_TTL_MINUTES: z.coerce.number().int().min(5).max(24 * 60).default(60),
    COOKIE_SAME_SITE: z.enum([ "strict", "lax", "none" ]).default("strict"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: z.enum([ "fatal", "error", "warn", "info", "debug", "trace", "silent" ]).optional(),
    EMAIL_USER: z.string().optional(),
    CLIENT_ID: z.string().optional(),
    CLIENT_SECRET: z.string().optional(),
    REFRESH_TOKEN: z.string().optional()
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
    const problems = parsed.error.issues.map(issue => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n")
    console.error(`Invalid environment configuration:\n${problems}`)
    process.exit(1)
}

const env = parsed.data

const isProduction = env.NODE_ENV === "production"
const isTest = env.NODE_ENV === "test"

if (env.JWT_SECRET === env.CSRF_SECRET) {
    console.error("Invalid environment configuration:\n  - JWT_SECRET and CSRF_SECRET must be different")
    process.exit(1)
}

const config = {
    env: env.NODE_ENV,
    isProduction,
    isTest,
    port: env.PORT,
    mongoUri: env.MONGO_URI,
    trustProxy: env.TRUST_PROXY,
    logLevel: env.LOG_LEVEL ?? (isTest ? "silent" : isProduction ? "info" : "debug"),
    clientOrigins: env.CLIENT_ORIGIN.split(",").map(origin => origin.trim()).filter(Boolean),
    jwt: {
        secret: env.JWT_SECRET,
        issuer: "bank-ledger-api",
        audience: "bank-ledger-client",
        ttlSeconds: env.SESSION_TTL_MINUTES * 60
    },
    csrf: {
        secret: env.CSRF_SECRET
    },
    cookie: {
        // SameSite=None is only accepted by browsers on Secure cookies
        secure: isProduction || env.COOKIE_SAME_SITE === "none",
        sameSite: env.COOKIE_SAME_SITE
    },
    email: {
        enabled: !isTest && Boolean(env.EMAIL_USER && env.CLIENT_ID && env.CLIENT_SECRET && env.REFRESH_TOKEN),
        user: env.EMAIL_USER,
        clientId: env.CLIENT_ID,
        clientSecret: env.CLIENT_SECRET,
        refreshToken: env.REFRESH_TOKEN
    }
}

module.exports = config
