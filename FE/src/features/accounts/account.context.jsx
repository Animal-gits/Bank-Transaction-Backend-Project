import { createContext, useState, useContext, useEffect } from "react";
import { AuthContext } from "../auth/auth.context";


export const AccountContext = createContext()

export const AccountProvider = ({ children }) => {
    const [ loading, setLoading ] = useState(false)
    const [ error, setError ] = useState(null)
    const [ accounts, setAccounts ] = useState([])

    const { user } = useContext(AuthContext)

    /* When the user logs out, forget their accounts so the next user never sees them */
    useEffect(() => {
        if (!user) {
            setAccounts([])
            setError(null)
        }
    }, [ user ])

    return (
        <AccountContext.Provider value={{ loading, setLoading, error, setError, accounts, setAccounts }}>
            {children}
        </AccountContext.Provider>
    )
}
