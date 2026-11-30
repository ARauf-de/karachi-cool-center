import crypto from "node:crypto";
import UsedCaptcha from "../models/usedCaptcha.model.js";
import ApiError from "./ApiError.js";

// Self-made image captcha (no Google / third party). Stateless: the server hands out an SVG picture plus a signed
// token that contains the expiry and an HMAC of the answer. The answer itself is never sent to the browser.
// A solved captcha can be used only once (its id is remembered in the database until it expires).
const TTL_MS = 5 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid arguments

const secret = () => {
    const s = process.env.OTP_SECRET || process.env.ACCESS_TOKEN_SECRET;
    if (!s) throw new Error("ACCESS_TOKEN_SECRET is not set");
    return `captcha:${s}`;
};
const sign = (exp, nonce, answer) => crypto.createHmac("sha256", secret()).update(`${exp}.${nonce}.${answer}`).digest("hex");
const b64 = (s) => Buffer.from(s).toString("base64url");

const rnd = (n) => crypto.randomInt(0, n);

const render = (text) => {
    const w = 170, h = 56;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#0f2740"/>`;
    for (let i = 0; i < 7; i++) {
        out += `<path d="M${rnd(w)} ${rnd(h)} Q${rnd(w)} ${rnd(h)} ${rnd(w)} ${rnd(h)}" stroke="hsl(${rnd(360)} 70% 62%)" stroke-width="1.4" fill="none" opacity="0.7"/>`;
    }
    for (let i = 0; i < 30; i++) out += `<circle cx="${rnd(w)}" cy="${rnd(h)}" r="${1 + rnd(2)}" fill="hsl(${rnd(360)} 60% 70%)" opacity="0.6"/>`;
    [...text].forEach((ch, i) => {
        const x = 18 + i * 28, y = 38 + rnd(8) - 4, rot = rnd(41) - 20;
        out += `<text x="${x}" y="${y}" font-family="Verdana,Arial,sans-serif" font-size="${28 + rnd(6)}" font-weight="700" fill="hsl(${rnd(360)} 85% 82%)" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    });
    return `${out}</svg>`;
};

export const makeCaptcha = () => {
    const text = Array.from({ length: 5 }, () => ALPHABET[rnd(ALPHABET.length)]).join("");
    const nonce = crypto.randomBytes(9).toString("hex");
    const exp = Date.now() + TTL_MS;
    const token = `${b64(`${exp}.${nonce}`)}.${sign(exp, nonce, text)}`;
    return { image: `data:image/svg+xml;base64,${Buffer.from(render(text)).toString("base64")}`, token, expiresInSeconds: TTL_MS / 1000 };
};

// Throws unless `answer` solves the captcha that `token` belongs to.
export const verifyCaptcha = async (token, answer) => {
    const bad = () => new ApiError(400, "Captcha is wrong or expired. Please try the new picture.", [], { captchaFailed: true });
    if (typeof token !== "string" || typeof answer !== "string") throw bad();
    const [head, sig] = token.split(".");
    if (!head || !sig) throw bad();
    let exp, nonce;
    try { [exp, nonce] = Buffer.from(head, "base64url").toString().split("."); } catch { throw bad(); }
    if (!exp || !nonce || Number(exp) < Date.now()) throw bad();

    const expected = Buffer.from(sign(exp, nonce, answer.trim().toUpperCase()), "hex");
    const given = /^[0-9a-f]{64}$/.test(sig) ? Buffer.from(sig, "hex") : Buffer.alloc(0);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) throw bad();

    try {
        await UsedCaptcha.create({ nonce, expiresAt: new Date(Number(exp) + 60_000) });
    } catch (e) {
        if (e?.code === 11000) throw bad(); // this picture was already used once
        throw e;
    }
};
