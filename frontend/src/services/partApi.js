import { get, post, patch, del } from "../lib/http";
export const partApi = {
  list: (q) => get("/parts", q),
  get: (id) => get(`/parts/${id}`),
  create: (b) => post("/parts", b),
  update: (id, b) => patch(`/parts/${id}`, b),
  adjust: (id, delta, note) => post(`/parts/${id}/adjust`, { delta, note }),
  remove: (id) => del(`/parts/${id}`)
};
