import { getAccounts, createAccount, getAccountBalance } from "../services/account.api"
import { useContext, useEffect, useState } from "react"
import { AccountContext } from "../account.context"
import { getErrorMessage } from "../../../utils/getErrorMessage"


export const useAccount = () => {

    const context = useContext(AccountContext)

    if (!context) {
        throw new Error("useAccount must be used within an AccountProvider")
    }

    const { loading, setLoading, error, setError, accounts, setAccounts } = context
    const [ creating, setCreating ] = useState(false)

    /**
     * - The accounts API doesn't return balances,
     *   so we ask for each account's balance and merge it in.
     */
    const fetchAccounts = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await getAccounts()

            const accountsWithBalance = await Promise.all(
                data.accounts.map(async (account) => {
                    const balanceData = await getAccountBalance(account._id)
                    return { ...account, balance: balanceData.balance }
                })
            )

            setAccounts(accountsWithBalance)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }

    const openAccount = async () => {
        setCreating(true)
        setError(null)
        try {
            const data = await createAccount()
            setAccounts([ ...accounts, { ...data.account, balance: 0 } ])
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setCreating(false)
        }
    }

    useEffect(() => {
        fetchAccounts()
    }, [])

    return { loading, error, accounts, creating, fetchAccounts, openAccount }

}
