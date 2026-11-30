import { get, post } from "../lib/http";
export const systemApi = {
  summary: () => get("/system/summary"),                                // { customers, appliances, repairs, products, requests, services, users }
  backup: () => get("/system/backup"),                                  // the whole backup as an object
  sendCode: (password) => post("/system/new-system/code", { password }),
  createNew: (body) => post("/system/new-system", body)                 // { password, code, confirmText, accounts, keepServices, shopName }
};
