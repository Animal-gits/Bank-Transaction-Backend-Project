import { createBrowserRouter, Navigate } from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import Protected from "./features/auth/components/Protected";
import Dashboard from "./features/accounts/pages/Dashboard";
import Transfer from "./features/transactions/pages/Transfer";
import AddFunds from "./features/transactions/pages/AddFunds";


export const router = createBrowserRouter([
    {
        path: "/login",
        element: <Login />
    },
    {
        path: "/register",
        element: <Register />
    },
    {
        path: "/",
        element: <Protected><Dashboard /></Protected>
    },
    {
        path: "/transfer",
        element: <Protected><Transfer /></Protected>
    },
    {
        path: "/add-funds",
        element: <Protected systemOnly><AddFunds /></Protected>
    },
    {
        path: "*",
        element: <Navigate to={"/"} />
    }
])
