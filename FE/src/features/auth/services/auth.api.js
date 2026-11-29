import axios from "axios"


const api = axios.create({
    baseURL: "http://localhost:3000",
    withCredentials: true
})


/**
 * @description Service to register a new user.
 */
export async function register({ name, email, password }) {

    const response = await api.post('/api/auth/register', {
        name, email, password
    })

    return response.data
}


/**
 * @description Service to login a user.
 */
export async function login({ email, password }) {

    const response = await api.post("/api/auth/login", {
        email, password
    })

    return response.data
}


/**
 * @description Service to logout the user (backend blacklists the token and clears the cookie).
 */
export async function logout() {

    const response = await api.post("/api/auth/logout")

    return response.data
}


/**
 * @description Service to get the currently logged in user.
 */
export async function getMe() {

    const response = await api.get("/api/auth/get-me")

    return response.data
}
