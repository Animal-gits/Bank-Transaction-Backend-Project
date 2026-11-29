import { createContext, useState } from "react";


export const TransactionContext = createContext()

export const TransactionProvider = ({ children }) => {
    const [ loading, setLoading ] = useState(false)
    const [ error, setError ] = useState(null)
    const [ successMessage, setSuccessMessage ] = useState(null)

    return (
        <TransactionContext.Provider value={{ loading, setLoading, error, setError, successMessage, setSuccessMessage }}>
            {children}
        </TransactionContext.Provider>
    )
}
