import { money, waHref } from "./format";

// Polite payment-due message (Roman Urdu), opened in WhatsApp. `shop` = shop name.
export const dueMessage = ({ name, billNo, due, shop }) =>
  `Assalam-o-Alaikum ${name || ""},\n${shop || "Hamari dukan"} ki taraf se yaad dehani: ${billNo ? `bill #${billNo} ka ` : ""}${money(due)} baqaya hai. Jab suhoolat ho ada kar dein. Shukriya!`;

export const dueLink = (phone, info) => waHref(phone, dueMessage(info));
