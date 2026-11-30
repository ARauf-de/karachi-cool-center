import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import Photo from "../models/photo.model.js";
import { isId } from "../utils/helpers.js";

// PUBLIC: GET /api/photos/:photoId  -> the raw picture or video saved by the database fallback.
// Understands "Range" requests, which browsers need to play and skip through a video.
export const getPhoto = asyncHandler(async (req, res) => {
    const id = req.params.photoId;
    if (!isId(id)) throw new ApiError(404, "File not found");
    const p = await Photo.findById(id);
    if (!p) throw new ApiError(404, "File not found");
    const data = p.data;
    const total = data.length;
    res.set("Content-Type", p.contentType);
    res.set("Accept-Ranges", "bytes");
    res.set("Cache-Control", "public, max-age=31536000, immutable"); // an id never changes its content

    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m && (m[1] || m[2])) {
        let start = m[1] ? parseInt(m[1], 10) : total - parseInt(m[2], 10);
        let end = m[1] && m[2] ? parseInt(m[2], 10) : total - 1;
        if (!(start >= 0) || start >= total) { res.set("Content-Range", `bytes */${total}`); return res.status(416).end(); }
        end = Math.min(end, total - 1);
        res.set("Content-Range", `bytes ${start}-${end}/${total}`);
        res.set("Content-Length", String(end - start + 1));
        return res.status(206).send(data.subarray(start, end + 1));
    }
    res.set("Content-Length", String(total));
    res.status(200).send(data);
});
