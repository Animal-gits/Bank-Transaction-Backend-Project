import { useAuth } from "../hooks/useAuth";
import { Navigate } from "react-router";
import Navbar from "../../../components/Navbar";
import React from 'react'

/**
 * - Only lets logged-in users see the page.
 * - With `systemOnly`, only system users (the bank) can see it.
 */
const Protected = ({ children, systemOnly = false }) => {
    const { loading, user } = useAuth()


    if (loading) {
        return (<main className='loading-screen'><h1>Loading...</h1></main>)
    }

    if (!user) {
        return <Navigate to={'/login'} />
    }

    if (systemOnly && !user.systemUser) {
        return <Navigate to={'/'} />
    }

    return (
        <>
            <Navbar />
            {children}
        </>
    )
}

export default Protected
