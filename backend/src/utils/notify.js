import ShopSettings from "../models/shopSettings.model.js";
import { sendMail } from "./sendEmail.js";

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

// Alerts the owner about a new public request: email (if configured) + optional CallMeBot WhatsApp.
// Never throws and is time-bounded, so a failing alert can never break the customer's request.
// Must be awaited by the caller (serverless platforms stop work after the response is sent).
export const notifyNewRequest = async (r) => {
    try {
        const s = (await ShopSettings.findOne({ key: "main" }).lean()) || {};
        const shop = s.shopName || "Shop";
        const lines = [
            `New repair request - ${shop}`,
            `Name: ${r.name}`,
            `Phone: ${r.phone}`,
            `Appliance: ${r.applianceType}${r.company ? " (" + r.company + ")" : ""}`,
            `Problem: ${r.problem}`,
            r.address ? `Address: ${r.address}` : "",
            r.homeService ? "Wants HOME SERVICE" : "",
            `Time: ${new Date().toLocaleString("en-GB", { timeZone: process.env.TZ_NAME || "Asia/Karachi" })}`
        ].filter(Boolean);
        const text = lines.join("\n");
        const jobs = [];

        const to = s.notifyEmail || s.email || process.env.NOTIFY_EMAIL;
        if (to) jobs.push(sendMail({ to, subject: `New request: ${r.name} - ${r.applianceType}`, text }));

        const { CALLMEBOT_PHONE, CALLMEBOT_APIKEY } = process.env;
        if (CALLMEBOT_PHONE && CALLMEBOT_APIKEY) {
            const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(CALLMEBOT_PHONE)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(CALLMEBOT_APIKEY)}`;
            jobs.push(fetch(url).then((x) => x.ok));
        }
        // Telegram bot: free, instant push notification on the owner's phone (most reliable option).
        const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
        if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
            jobs.push(
                fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text })
                }).then(async (x) => { if (!x.ok) console.error("Telegram alert failed:", x.status, await x.text().catch(() => "")); })
            );
        }
        await withTimeout(Promise.allSettled(jobs), 8000);
    } catch (e) {
        console.error("notifyNewRequest failed:", e.message);
    }
};
