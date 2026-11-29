/**
 * @description Format a number as Pakistani Rupees, e.g. 5000 -> Rs 5,000
 */
export const formatMoney = (amount) => {

    return new Intl.NumberFormat("en-PK", {
        style: "currency",
        currency: "PKR"
    }).format(amount)
}
