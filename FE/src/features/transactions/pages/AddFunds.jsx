import React, { useState } from 'react'
import "../style/transaction.scss"
import { useTransaction } from '../hooks/useTransaction'
import { useAccount } from '../../accounts/hooks/useAccount'

/**
 * - Only system users (the bank) can open this page.
 * - Money comes from the system user's own account into a customer's account.
 */
const AddFunds = () => {

    const { loading, error, successMessage, addFunds } = useTransaction()
    const { accounts, fetchAccounts } = useAccount()

    const [ toAccount, setToAccount ] = useState("")
    const [ amount, setAmount ] = useState("")
    const [ idempotencyKey, setIdempotencyKey ] = useState(() => crypto.randomUUID())

    const handleSubmit = async (e) => {
        e.preventDefault()

        const success = await addFunds({
            toAccount: toAccount.trim(),
            amount: Number(amount),
            idempotencyKey
        })

        if (success) {
            setToAccount("")
            setAmount("")
            setIdempotencyKey(crypto.randomUUID())
            fetchAccounts()
        }
    }

    return (
        <main className='page transaction-page'>

            <header className='page-header'>
                <div>
                    <h1>Add <span className='highlight'>funds</span></h1>
                    <p>As the bank, credit money to a customer's account</p>
                </div>
            </header>

            <div className='card transaction-card'>

                {accounts.length === 0 ? (
                    <p className='message info-message'>The system user needs its own account first. Open one from the dashboard, the funds are sent from it.</p>
                ) : (
                    <form onSubmit={handleSubmit}>

                        <div className="input-group">
                            <label htmlFor="toAccount">Customer account ID</label>
                            <input
                                value={toAccount}
                                onChange={(e) => { setToAccount(e.target.value) }}
                                type="text" id="toAccount" placeholder="Paste the customer's account ID" required />
                        </div>

                        <div className="input-group">
                            <label htmlFor="amount">Amount (PKR)</label>
                            <input
                                value={amount}
                                onChange={(e) => { setAmount(e.target.value) }}
                                type="number" id="amount" min="1" step="0.01" placeholder='0.00' required />
                        </div>

                        {error && <p className='message error-message'>{error}</p>}
                        {successMessage && <p className='message success-message'>{successMessage}</p>}

                        <button disabled={loading} className='button primary-button'>
                            {loading ? "Adding funds..." : "Add funds"}
                        </button>
                    </form>
                )}
            </div>
        </main>
    )
}

export default AddFunds
