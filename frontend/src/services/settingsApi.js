import { get, http } from "../lib/http";
export const settingsApi = {
  get: () => get("/settings"),
  // multipart/form-data: text fields + optional "logo" file, or removeLogo=true
  update: (formData) => http("/settings", { method: "PATCH", body: formData })
};
