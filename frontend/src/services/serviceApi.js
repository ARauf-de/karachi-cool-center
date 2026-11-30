import { get, post, patch, del } from "../lib/http";
export const serviceApi = {
  listPublic: () => get("/services"),                // active only, no auth
  listManage: () => get("/services/manage"),         // includes hidden
  create: (b) => post("/services", b),               // { serviceType, servicePayment, description, isActive }
  update: (id, b) => patch(`/services/${id}`, b),
  remove: (id) => del(`/services/${id}`)
};
