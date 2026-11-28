const nodemailer = require('nodemailer');
const config = require("../config/env")
const logger = require("../config/logger")
const { formatMoney } = require("../config/constants")

let transporter;

/* Created lazily so the app (and the test suite) can run without email credentials */
function getTransporter() {
    transporter ??= nodemailer.createTransport({
        service: 'gmail',
        auth: {
            type: 'OAuth2',
            user: config.email.user,
            clientId: config.email.clientId,
            clientSecret: config.email.clientSecret,
            refreshToken: config.email.refreshToken,
        },
    });

    return transporter;
}

/* User-controlled values (names, descriptions) must never be injected into HTML unescaped */
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * - Email is a side effect: failures are logged and never fail the request.
 */
const sendEmail = async (to, subject, text, html) => {
    if (!config.email.enabled) {
        logger.debug({ subject }, 'Email disabled, skipping send');
        return;
    }

    try {
        const info = await getTransporter().sendMail({
            from: `"Backend Ledger" <${config.email.user}>`,
            to,
            subject,
            text,
            html,
        });

        logger.info({ messageId: info.messageId }, 'Email sent');
    } catch (error) {
        logger.error({ err: error }, 'Error sending email');
    }
};


async function sendRegistrationEmail(userEmail, name) {
    const subject = 'Welcome to Backend Ledger!';
    const text = `Hello ${name},\n\nThank you for registering at Backend Ledger. We're excited to have you on board!\n\nBest regards,\nThe Backend Ledger Team`;
    const html = `<p>Hello ${escapeHtml(name)},</p><p>Thank you for registering at Backend Ledger. We're excited to have you on board!</p><p>Best regards,<br>The Backend Ledger Team</p>`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionEmail(userEmail, name, amount, currency, toAccount) {
    const formatted = formatMoney(amount, currency);
    const subject = 'Transaction Successful!';
    const text = `Hello ${name},\n\nYour transaction of ${formatted} to account ${toAccount} was successful.\n\nBest regards,\nThe Backend Ledger Team`;
    const html = `<p>Hello ${escapeHtml(name)},</p><p>Your transaction of ${escapeHtml(formatted)} to account ${escapeHtml(toAccount)} was successful.</p><p>Best regards,<br>The Backend Ledger Team</p>`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendAccountCreditedEmail(userEmail, name, amount, currency, account) {
    const formatted = formatMoney(amount, currency);
    const subject = 'Your account has been credited';
    const text = `Hello ${name},\n\nYour account ${account} has been credited with ${formatted}.\n\nBest regards,\nThe Backend Ledger Team`;
    const html = `<p>Hello ${escapeHtml(name)},</p><p>Your account ${escapeHtml(account)} has been credited with ${escapeHtml(formatted)}.</p><p>Best regards,<br>The Backend Ledger Team</p>`;

    await sendEmail(userEmail, subject, text, html);
}

module.exports = {
    sendRegistrationEmail,
    sendTransactionEmail,
    sendAccountCreditedEmail,
    escapeHtml
};
