import { get, patch, del } from "../lib/http";
export const teamApi = {
  list: () => get("/team"),
  assignable: () => get("/team/assignable"),          // [{ _id, fullname, username }] for "assign to"
  update: (id, b) => patch(`/team/${id}`, b),        // { role?, isApproved? }
  remove: (id) => del(`/team/${id}`)
};
