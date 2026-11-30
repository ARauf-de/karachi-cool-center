import { get, post, patch, del } from "../lib/http";
export const expenseApi = {
  list: (q) => get("/expenses", q),
  create: (b) => post("/expenses", b),
  update: (id, b) => patch(`/expenses/${id}`, b),
  remove: (id) => del(`/expenses/${id}`)
};
