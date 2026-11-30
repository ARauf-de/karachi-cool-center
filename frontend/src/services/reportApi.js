import { get } from "../lib/http";
export const reportApi = { summary: (q) => get("/reports/summary", q) }; // { from, to } as YYYY-MM-DD
