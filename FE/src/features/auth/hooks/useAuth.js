import { useContext, useState } from "react";
import { AuthContext } from "../auth.context";
import { login, register, logout, getMe } from "../services/auth.api";
import { getErrorMessage } from "../../../utils/getErrorMessage";



export const useAuth = () => {

    const context = useContext(AuthContext)

    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider")
    }

    const { user, setUser, loading, error, setError } = context
    const [ submitting, setSubmitting ] = useState(false)


    /**
     * - After login/register we call get-me, because only get-me
     *   tells us if the user is a system user (needed for the Add Funds page)
     */
    const handleLogin = async ({ email, password }) => {
        setSubmitting(true)
        setError(null)
        try {
            await login({ email, password })
            const data = await getMe()
            setUser(data.user)
            return true
        } catch (err) {
            setError(getErrorMessage(err))
            return false
        } finally {
            setSubmitting(false)
        }
    }

    const handleRegister = async ({ name, email, password }) => {
        setSubmitting(true)
        setError(null)
        try {
            await register({ name, email, password })
            const data = await getMe()
            setUser(data.user)
            return true
        } catch (err) {
            setError(getErrorMessage(err))
            return false
        } finally {
            setSubmitting(false)
        }
    }

    const handleLogout = async () => {
        try {
            await logout()
        } catch (err) {
            console.log(err)
        } finally {
            setUser(null)
        }
    }

    const clearError = () => setError(null)

    return { user, loading, error, submitting, handleRegister, handleLogin, handleLogout, clearError }
}
