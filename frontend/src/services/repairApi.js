import { get, post, patch, del } from "../lib/http";
export const repairApi = {
  list: (q) => get("/repairs", q),                   // { status, customer, appliance, claims, q, from, to, page, limit }
  get: (id) => get(`/repairs/${id}`),
  create: (b) => post("/repairs", b),
  update: (id, b) => patch(`/repairs/${id}`, b),
  remove: (id) => del(`/repairs/${id}`),
  assignBillNo: (id) => post(`/repairs/${id}/bill-no`, {}),
  followups: (q) => get("/repairs/followups", q),   // { months, page, limit }
  warranties: (q) => get("/repairs/warranties", q), // { state: active|expiring|expired, days, page, limit }
  warrantyCandidates: (appliance) => get("/repairs/warranty-candidates", { appliance })
};
