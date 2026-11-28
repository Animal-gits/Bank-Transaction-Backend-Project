const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")

const BCRYPT_ROUNDS = 12

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [ true, "Email is required for creating a user" ],
        trim: true,
        lowercase: true,
        maxlength: 254,
        match: [ /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, "Invalid Email address" ],
        unique: [ true, "Email already exists." ]
    },
    name: {
        type: String,
        required: [ true, "Name is required for creating an account" ],
        trim: true,
        maxlength: 100
    },
    password: {
        type: String,
        required: [ true, "Password is required for creating an account" ],
        minlength: [ 8, "Password must be at least 8 characters" ],
        select: false
    },
    systemUser: {
        type: Boolean,
        default: false,
        immutable: true,
        select: false
    }
}, {
    timestamps: true
})

userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return
    }

    this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS)
})

userSchema.methods.comparePassword = async function (password) {
    return await bcrypt.compare(password, this.password)
}

userSchema.methods.toPublicJSON = function () {
    return {
        _id: this._id,
        email: this.email,
        name: this.name,
        isSystemUser: Boolean(this.systemUser)
    }
}

/**
 * - Used when the email is unknown so a failed login takes as long as a wrong password.
 *   Without it, response timing reveals which emails are registered.
 */
let dummyHash
userSchema.statics.compareWithDummyHash = async function (password) {
    dummyHash ??= await bcrypt.hash("dummy-password-for-timing", BCRYPT_ROUNDS)
    await bcrypt.compare(password, dummyHash)
    return false
}

const userModel = mongoose.model("user", userSchema)

module.exports = userModel
