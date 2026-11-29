/**
 * @description Read the error message sent by the backend ({ message: "..." }),
 * or fall back to a generic message (e.g. when the server is not running).
 */
export const getErrorMessage = (err) => {

    if (err.response?.data?.message) {
        return err.response.data.message
    }

    if (err.code === "ERR_NETWORK") {
        return "Cannot reach the server. Is the backend running?"
    }

    return "Something went wrong, please try again"
}
