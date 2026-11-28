const { z } = require("zod")
const {
    SUPPORTED_CURRENCIES,
    MAX_TRANSFER_AMOUNT,
    MAX_FUNDING_AMOUNT,
    ACCOUNT_STATUS
} = require("../config/constants")

/**
 * - Every request body/param/query is parsed through a strict schema before it
 *   reaches a controller. Because each field is coerced to a primitive of the
 *   expected type, user input can never smuggle MongoDB operators such as
 *   { "$gt": "" } into a query (NoSQL injection).
 */

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Must be a valid id").toLowerCase()

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Invalid email address"))

const password = z.string()
    .min(8, "Password must be at least 8 characters")
    .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 bytes")
    .refine(value => /[A-Za-z]/.test(value) && /\d/.test(value), "Password must contain at least one letter and one number")

const name = z.string().trim().min(1, "Name is required").max(100)

/* Amounts are integers in minor units, e.g. 1050 = ₹10.50 */
const amount = (max) => z.number().int("Amount must be an integer in minor units (e.g. paise)").positive("Amount must be greater than zero").max(max)

/* Client-generated, e.g. crypto.randomUUID() */
const idempotencyKey = z.string().trim().min(8).max(128).regex(/^[A-Za-z0-9_\-:.]+$/, "Idempotency key contains invalid characters")

const description = z.string().trim().max(140).optional()

const registerSchema = z.strictObject({
    email,
    password,
    name
})

const loginSchema = z.strictObject({
    email,
    password: z.string().min(1, "Password is required").max(1024)
})

const createAccountSchema = z.strictObject({
    currency: z.enum(SUPPORTED_CURRENCIES).optional()
})

const accountIdParamSchema = z.object({
    accountId: objectId
})

const historyQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    cursor: objectId.optional()
})

const updateAccountStatusSchema = z.strictObject({
    status: z.enum(Object.values(ACCOUNT_STATUS))
})

const transferSchema = z.strictObject({
    fromAccount: objectId,
    toAccount: objectId,
    amount: amount(MAX_TRANSFER_AMOUNT),
    idempotencyKey,
    description
})

const fundingSchema = z.strictObject({
    toAccount: objectId,
    amount: amount(MAX_FUNDING_AMOUNT),
    idempotencyKey,
    /* Reference of the verified external deposit (wire/UTR/cheque number) backing these funds */
    reference: z.string().trim().min(4).max(64).regex(/^[A-Za-z0-9_\-/.]+$/, "Reference contains invalid characters"),
    description
})

module.exports = {
    registerSchema,
    loginSchema,
    createAccountSchema,
    accountIdParamSchema,
    historyQuerySchema,
    updateAccountStatusSchema,
    transferSchema,
    fundingSchema
}
