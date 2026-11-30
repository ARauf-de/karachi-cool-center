import { get } from "../lib/http";
export const dashboardApi = { get: () => get("/dashboard"), alerts: () => get("/alerts") };
