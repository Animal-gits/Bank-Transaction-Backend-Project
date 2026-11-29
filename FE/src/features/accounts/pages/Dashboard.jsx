import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import "../style/dashboard.scss"
import { useAccount } from '../hooks/useAccount'
import { useAuth } from '../../auth/hooks/useAuth'
import { formatMoney } from '../../../utils/formatMoney'

const MAX_ACCOUNTS = 3

const Dashboard = () => {

    const { user } = useAuth()
    const { loading, error, accounts, creating, openAccount } = useAccount()
    const [ copiedId, setCopiedId ] = useState(null)
    const navigate = useNavigate()

    const totalBalance = accounts.reduce((total, account) => total + account.balance, 0)
    const openAccountsCount = accounts.filter(account => account.status !== "CLOSED").length

    const copyAccountId = async (accountId) => {
        await navigator.clipboard.writeText(accountId)
        setCopiedId(accountId)
        setTimeout(() => setCopiedId(null), 1500)
    }

    return (
        <main className='page dashboard-page'>

            {/* Page Header */}
            <header className='page-header'>
                <div>
                    <h1>Hello, <span className='highlight'>{user.name}</span></h1>
                    <p>Here is an overview of your accounts</p>
                </div>
                <button
                    onClick={openAccount}
                    disabled={creating || openAccountsCount >= MAX_ACCOUNTS}
                    className='button primary-button'>
                    {creating ? "Opening..." : "+ Open new account"}
                </button>
            </header>

            {error && <p className='message error-message'>{error}</p>}

            {user.systemUser && (
                <p className='message info-message'>
                    You are logged in as the <strong>system user</strong> (the bank). Your account's balance goes
                    negative when you add funds to customers: it shows how much money the bank has given out.
                </p>
            )}

            {/* Summary */}
            <section className='summary'>
                <div className='card summary__item'>
                    <span className='summary__label'>Total balance</span>
                    <span className='summary__value'>{formatMoney(totalBalance)}</span>
                </div>
                <div className='card summary__item'>
                    <span className='summary__label'>Accounts</span>
                    <span className='summary__value'>{openAccountsCount} <small>/ {MAX_ACCOUNTS}</small></span>
                </div>
            </section>

            {/* Accounts List */}
            <section className='accounts'>
                <h2>Your accounts</h2>

                {loading && accounts.length === 0 && <p className='muted'>Loading your accounts...</p>}

                {!loading && accounts.length === 0 && (
                    <div className='card empty-state'>
                        <h3>No accounts yet</h3>
                        <p>Open your first account to start receiving and sending money.</p>
                    </div>
                )}

                <ul className='accounts-list'>
                    {accounts.map((account, index) => (
                        <li key={account._id} className='card account-card'>

                            <div className='account-card__top'>
                                <span className='account-card__title'>Account {index + 1}</span>
                                <span className={`status status--${account.status.toLowerCase()}`}>{account.status}</span>
                            </div>

                            <span className={`account-card__balance ${account.balance < 0 ? 'negative' : ''}`}>
                                {formatMoney(account.balance)}
                            </span>

                            <div className='account-card__id'>
                                <span title='Share this ID to receive money'>{account._id}</span>
                                <button onClick={() => copyAccountId(account._id)} className='copy-btn'>
                                    {copiedId === account._id ? "Copied!" : "Copy"}
                                </button>
                            </div>

                            <button
                                onClick={() => navigate("/transfer", { state: { fromAccount: account._id } })}
                                disabled={account.status !== "ACTIVE"}
                                className='button secondary-button'>
                                Send money
                            </button>
                        </li>
                    ))}
                </ul>
            </section>
        </main>
    )
}

export default Dashboard
