import { get, post, patch, del } from "../lib/http";
export const applianceApi = {
  list: (q) => get("/appliances", q),                // { owner, type, search, page, limit }
  get: (id) => get(`/appliances/${id}`),
  create: (b) => post("/appliances", b),             // { owner, applianceName, applianceCompany, applianceModel, applianceType }
  update: (id, b) => patch(`/appliances/${id}`, b),
  remove: (id) => del(`/appliances/${id}`)
};
