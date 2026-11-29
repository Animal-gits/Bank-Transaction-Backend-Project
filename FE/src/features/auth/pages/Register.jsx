import React, { useState, useEffect } from 'react'
import { useNavigate, Link, Navigate } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'

const Register = () => {

    const navigate = useNavigate()
    const [ name, setName ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    const { user, loading, error, submitting, handleRegister, clearError } = useAuth()

    useEffect(() => {
        clearError()
    }, [])

    const handleSubmit = async (e) => {
        e.preventDefault()
        const success = await handleRegister({ name, email, password })
        if (success) {
            navigate("/")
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
                    <h1>Create your <span className='highlight'>account</span></h1>
                    <p>Register to open a bank account and send money</p>
                </div>

                {error && <p className='message error-message'>{error}</p>}

                <form onSubmit={handleSubmit}>

                    <div className="input-group">
                        <label htmlFor="name">Name</label>
                        <input
                            onChange={(e) => { setName(e.target.value) }}
                            type="text" id="name" name='name' placeholder='Enter your full name' required />
                    </div>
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
                            type="password" id="password" name='password' placeholder='Enter password' minLength={6} required />
                        <span className='hint'>At least 6 characters</span>
                    </div>

                    <button disabled={submitting} className='button primary-button' >
                        {submitting ? "Creating account..." : "Register"}
                    </button>

                </form>

                <p>Already have an account? <Link to={"/login"} >Login</Link> </p>
            </div>
        </main>
    )
}

export default Register
