import axios from "axios";

const api = axios.create({
    baseURL: "http://localhost:3000",
    withCredentials: true,
})


/**
 * @description Service to get all accounts of the logged in user.
 */
export const getAccounts = async () => {
    const response = await api.get("/api/accounts/")

    return response.data
}


/**
 * @description Service to open a new account for the logged in user.
 */
export const createAccount = async () => {
    const response = await api.post("/api/accounts/")

    return response.data
}


/**
 * @description Service to get the balance of one account (calculated from the ledger).
 */
export const getAccountBalance = async (accountId) => {
    const response = await api.get(`/api/accounts/balance/${accountId}`)

    return response.data
}
