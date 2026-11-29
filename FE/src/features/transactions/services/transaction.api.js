import axios from "axios";

const api = axios.create({
    baseURL: "http://localhost:3000",
    withCredentials: true,
})


/**
 * @description Service to send money from one of your accounts to another account.
 * - idempotencyKey: a unique id for this transfer, so if the request is sent twice
 *   (double click, network retry) the money is only moved once.
 */
export const createTransaction = async ({ fromAccount, toAccount, amount, idempotencyKey }) => {
    const response = await api.post("/api/transactions/", {
        fromAccount, toAccount, amount, idempotencyKey
    })

    return response.data
}


/**
 * @description Service for the system user (the bank) to add initial funds to an account.
 */
export const createInitialFunds = async ({ toAccount, amount, idempotencyKey }) => {
    const response = await api.post("/api/transactions/system/initial-funds", {
        toAccount, amount, idempotencyKey
    })

    return response.data
}
