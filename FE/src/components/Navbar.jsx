import React from 'react'
import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/hooks/useAuth'
import "./navbar.scss"

const Navbar = () => {

    const { user, handleLogout } = useAuth()
    const navigate = useNavigate()

    const onLogout = async () => {
        await handleLogout()
        navigate("/login")
    }

    return (
        <nav className='navbar'>
            <div className='navbar__inner'>

                <NavLink to={"/"} className='navbar__brand'>
                    Ledger<span className='highlight'>Bank</span>
                </NavLink>

                <div className='navbar__links'>
                    <NavLink to={"/"} end>Dashboard</NavLink>
                    <NavLink to={"/transfer"}>Transfer</NavLink>
                    {user?.systemUser && <NavLink to={"/add-funds"}>Add Funds</NavLink>}
                </div>

                <div className='navbar__user'>
                    <span className='navbar__name'>
                        {user?.name}
                        {user?.systemUser && <span className='badge'>System</span>}
                    </span>
                    <button onClick={onLogout} className='button secondary-button'>Logout</button>
                </div>

            </div>
        </nav>
    )
}

export default Navbar
