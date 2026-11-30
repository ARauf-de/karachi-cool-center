import { post } from "../lib/http";
export const trackApi = { find: (billNo, phone) => post("/track", { billNo, phone }) }; // public
