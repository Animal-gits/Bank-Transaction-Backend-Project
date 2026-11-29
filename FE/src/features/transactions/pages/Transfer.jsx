import React, { useState } from 'react'
import { useLocation } from 'react-router'
import "../style/transaction.scss"
import { useTransaction } from '../hooks/useTransaction'
import { useAccount } from '../../accounts/hooks/useAccount'
import { formatMoney } from '../../../utils/formatMoney'

const Transfer = () => {

    const { loading, error, successMessage, sendMoney } = useTransaction()
    const { accounts, fetchAccounts } = useAccount()
    const location = useLocation()

    const activeAccounts = accounts.filter(account => account.status === "ACTIVE")

    const [ selectedFromAccount, setFromAccount ] = useState(location.state?.fromAccount || "")
    const [ toAccount, setToAccount ] = useState("")
    const [ amount, setAmount ] = useState("")

    /**
     * - One idempotency key per transfer.
     * - If the same transfer is retried, the same key is sent, so the backend won't move the money twice.
     * - A new key is created only after a transfer succeeds.
     */
    const [ idempotencyKey, setIdempotencyKey ] = useState(() => crypto.randomUUID())

    /* If no account was picked yet, use the first active one */
    const fromAccount = selectedFromAccount || activeAccounts[ 0 ]?._id || ""

    const selectedAccount = accounts.find(account => account._id === fromAccount)

    const handleSubmit = async (e) => {
        e.preventDefault()

        const success = await sendMoney({
            fromAccount,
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
                    <h1>Send <span className='highlight'>money</span></h1>
                    <p>Transfer money from your account to any other account</p>
                </div>
            </header>

            <div className='card transaction-card'>

                {activeAccounts.length === 0 ? (
                    <p className='message info-message'>You need an ACTIVE account with money to send a transfer. Open one from the dashboard.</p>
                ) : (
                    <form onSubmit={handleSubmit}>

                        <div className="input-group">
                            <label htmlFor="fromAccount">From</label>
                            <select
                                id="fromAccount"
                                value={fromAccount}
                                onChange={(e) => { setFromAccount(e.target.value) }}>
                                {activeAccounts.map((account, index) => (
                                    <option key={account._id} value={account._id}>
                                        Account {index + 1} • {formatMoney(account.balance)}
                                    </option>
                                ))}
                            </select>
                            {selectedAccount && (
                                <span className='hint'>Available: {formatMoney(selectedAccount.balance)}</span>
                            )}
                        </div>

                        <div className="input-group">
                            <label htmlFor="toAccount">To (account ID)</label>
                            <input
                                value={toAccount}
                                onChange={(e) => { setToAccount(e.target.value) }}
                                type="text" id="toAccount" placeholder='Paste the receiver account ID' required />
                            <span className='hint'>Ask the receiver to copy their account ID from their dashboard</span>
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
                            {loading ? "Processing transfer..." : "Send money"}
                        </button>

                        {loading && <p className='hint processing-hint'>Please wait, a transfer can take around 30–40 seconds. Don't close this page.</p>}
                    </form>
                )}
            </div>
        </main>
    )
}

export default Transfer
