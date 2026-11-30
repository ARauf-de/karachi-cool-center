import { get, post, patch, del } from "../lib/http";
export const requestApi = {
  create: (b) => post("/service-requests", b),       // public (includes honeypot field "website")
  list: (q) => get("/service-requests", q),
  setStatus: (id, status) => patch(`/service-requests/${id}/status`, { status }),
  convert: (id) => post(`/service-requests/${id}/convert`),
  remove: (id) => del(`/service-requests/${id}`)
};
