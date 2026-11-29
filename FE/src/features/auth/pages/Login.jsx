import React, { useState, useEffect } from 'react'
import { useNavigate, Link, Navigate } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'

const Login = () => {

    const { user, loading, error, submitting, handleLogin, clearError } = useAuth()
    const navigate = useNavigate()

    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    useEffect(() => {
        clearError()
    }, [])

    const handleSubmit = async (e) => {
        e.preventDefault()
        const success = await handleLogin({ email, password })
        if (success) {
            navigate('/')
        }
    }

    if (loading) {
        return (<main className='loading-screen'><h1>Loading.......</h1></main>)
    }

    if (user) {
        return <Navigate to={'/'} />
    }


    return (
        <main className='auth-page'>
            <div className="form-container">
                <div className="form-header">
                    <h1>Welcome <span className='highlight'>back</span></h1>
                    <p>Login to manage your accounts and transfers</p>
                </div>

                {error && <p className='message error-message'>{error}</p>}

                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="email">Email</label>
                        <input
                            onChange={(e) => { setEmail(e.target.value) }}
                            type="email" id="email" name='email' placeholder='Enter email address' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            onChange={(e) => { setPassword(e.target.value) }}
                            type="password" id="password" name='password' placeholder='Enter password' required />
                    </div>
                    <button disabled={submitting} className='button primary-button' >
                        {submitting ? "Logging in..." : "Login"}
                    </button>
                </form>
                <p>Don't have an account? <Link to={"/register"} >Register</Link> </p>
            </div>
        </main>
    )
}

export default Login
