import { createContext, useState, useEffect } from "react";
import { getMe } from "./services/auth.api";


export const AuthContext = createContext()


export const AuthProvider = ({ children }) => {

    const [ user, setUser ] = useState(null)
    const [ loading, setLoading ] = useState(true)
    const [ error, setError ] = useState(null)

    /**
     * - Check once (when the app opens) if the user is already logged in.
     * - The token lives in an httpOnly cookie, so we can't read it in JS,
     *   we ask the backend instead.
     */
    useEffect(() => {

        const getAndSetUser = async () => {
            try {
                const data = await getMe()
                setUser(data.user)
            } catch {
                setUser(null)
            } finally {
                setLoading(false)
            }
        }

        getAndSetUser()

    }, [])


    return (
        <AuthContext.Provider value={{ user, setUser, loading, setLoading, error, setError }} >
            {children}
        </AuthContext.Provider>
    )

}
