import { get, post, patch } from "../lib/http";
export const authApi = {
  captcha: () => get("/auth/captcha"),                           // { image (data URL), token }
  register: (b) => post("/auth/register", b),                    // { username, fullname, email, password }
  verifyOtp: (email, otp) => post("/auth/verify-otp", { email, otp }),
  verifyLoginOtp: (email, otp) => post("/auth/verify-login-otp", { email, otp }),
  resendOtp: (email) => post("/auth/resend-otp", { email }),
  login: (identifier, password, captcha) => post("/auth/login", { identifier, password, captchaToken: captcha?.token, captchaAnswer: captcha?.answer }),
  logout: () => post("/auth/logout"),
  me: () => get("/auth/me"),
  updateAccount: (fullname) => patch("/auth/account", { fullname }),
  changePassword: (oldPassword, newPassword) => post("/auth/change-password", { oldPassword, newPassword })
};
