import { get, post, patch, del } from "../lib/http";
// create / update take FormData (text fields + "photos" files; update also takes removePhotos = JSON array of publicIds)
export const productApi = {
  list: (q) => get("/products", q),                  // { status, type, q, page, limit } -> { items, total, pages, counts }
  create: (fd) => post("/products", fd),
  update: (id, fd) => patch(`/products/${id}`, fd),
  remove: (id) => del(`/products/${id}`),
  signature: () => get("/products/upload-signature"), // { cloudName, apiKey, timestamp, signature, folder } or 503 when Cloudinary is off
  publicList: () => get("/products/public")          // website: items in stock marked "show on website"
};
