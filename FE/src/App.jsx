import { RouterProvider } from "react-router"
import { router } from "./app.routes.jsx"
import { AuthProvider } from "./features/auth/auth.context.jsx"
import { AccountProvider } from "./features/accounts/account.context.jsx"
import { TransactionProvider } from "./features/transactions/transaction.context.jsx"

function App() {

  return (
    <AuthProvider>
      <AccountProvider>
        <TransactionProvider>
          <RouterProvider router={router} />
        </TransactionProvider>
      </AccountProvider>
    </AuthProvider>
  )
}

export default App
