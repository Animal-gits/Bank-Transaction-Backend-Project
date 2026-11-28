/**
 * - Money is always stored and transferred as an integer number of minor units
 *   (paise for INR, cents for USD/EUR). This avoids floating point rounding
 *   errors, e.g. 0.1 + 0.2 !== 0.3.
 */
const CURRENCIES = {
    INR: { minorUnits: 2, locale: "en-IN" },
    USD: { minorUnits: 2, locale: "en-US" },
    EUR: { minorUnits: 2, locale: "de-DE" }
}

const SUPPORTED_CURRENCIES = Object.keys(CURRENCIES)

const DEFAULT_CURRENCY = "INR"

/* Upper bound for a single transfer: 10,00,000.00 in major units */
const MAX_TRANSFER_AMOUNT = 100_000_000

/* Upper bound for a single funding event: 1,00,00,000.00 in major units */
const MAX_FUNDING_AMOUNT = 1_000_000_000

const MAX_ACCOUNTS_PER_USER = 5

const ACCOUNT_STATUS = Object.freeze({
    ACTIVE: "ACTIVE",
    FROZEN: "FROZEN",
    CLOSED: "CLOSED"
})

const TRANSACTION_TYPE = Object.freeze({
    TRANSFER: "TRANSFER",
    FUNDING: "FUNDING"
})

const TRANSACTION_STATUS = Object.freeze({
    PENDING: "PENDING",
    COMPLETED: "COMPLETED",
    FAILED: "FAILED",
    REVERSED: "REVERSED"
})

function formatMoney(amountInMinorUnits, currency) {
    const { minorUnits, locale } = CURRENCIES[ currency ] ?? CURRENCIES[ DEFAULT_CURRENCY ]

    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amountInMinorUnits / 10 ** minorUnits)
}

module.exports = {
    CURRENCIES,
    SUPPORTED_CURRENCIES,
    DEFAULT_CURRENCY,
    MAX_TRANSFER_AMOUNT,
    MAX_FUNDING_AMOUNT,
    MAX_ACCOUNTS_PER_USER,
    ACCOUNT_STATUS,
    TRANSACTION_TYPE,
    TRANSACTION_STATUS,
    formatMoney
}
