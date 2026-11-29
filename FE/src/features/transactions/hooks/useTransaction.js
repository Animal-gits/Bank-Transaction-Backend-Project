import { createTransaction, createInitialFunds } from "../services/transaction.api"
import { useContext, useEffect } from "react"
import { TransactionContext } from "../transaction.context"
import { getErrorMessage } from "../../../utils/getErrorMessage"


export const useTransaction = () => {

    const context = useContext(TransactionContext)

    if (!context) {
        throw new Error("useTransaction must be used within a TransactionProvider")
    }

    const { loading, setLoading, error, setError, successMessage, setSuccessMessage } = context

    const sendMoney = async ({ fromAccount, toAccount, amount, idempotencyKey }) => {
        setLoading(true)
        setError(null)
        setSuccessMessage(null)
        try {
            const data = await createTransaction({ fromAccount, toAccount, amount, idempotencyKey })
            setSuccessMessage(data.message)
            return true
        } catch (err) {
            setError(getErrorMessage(err))
            return false
        } finally {
            setLoading(false)
        }
    }

    const addFunds = async ({ toAccount, amount, idempotencyKey }) => {
        setLoading(true)
        setError(null)
        setSuccessMessage(null)
        try {
            const data = await createInitialFunds({ toAccount, amount, idempotencyKey })
            setSuccessMessage(data.message)
            return true
        } catch (err) {
            setError(getErrorMessage(err))
            return false
        } finally {
            setLoading(false)
        }
    }

    /* Clear old messages when a page using this hook opens */
    useEffect(() => {
        setError(null)
        setSuccessMessage(null)
    }, [])

    return { loading, error, successMessage, sendMoney, addFunds }

}
