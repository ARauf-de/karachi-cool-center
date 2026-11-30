import { get } from "../lib/http";
export const activityApi = { list: (q) => get("/activity", q) };
