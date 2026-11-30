import { get, post, patch, del } from "../lib/http";
export const customerApi = {
  list: (q) => get("/customers", q),                 // { search, page, limit } -> { items, total, pages }
  get: (id) => get(`/customers/${id}`),              // includes appliances + repairCount
  create: (b) => post("/customers", b),              // { customerName, customerPhone_no, customerAddress }
  update: (id, b) => patch(`/customers/${id}`, b),
  remove: (id) => del(`/customers/${id}`)
};
