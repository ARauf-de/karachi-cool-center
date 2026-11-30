import ApiError from "../utils/ApiError.js";

export const notFound = (req, res) =>
    res.status(404).json({ success: false, statuscode: 404, message: "Route not found" });

export const errorHandler = (err, req, res, next) => {
    let status = 500;
    let message = "Internal server error";
    let extra = null;

    if (err instanceof ApiError) {
        status = err.statusCode;
        message = err.message;
        extra = err.extra;
    } else if (err?.name === "ValidationError") {
        status = 400;
        message = Object.values(err.errors).map((e) => e.message).join(", ");
    } else if (err?.name === "CastError") {
        status = 400;
        message = `Invalid ${err.path}`;
    } else if (err?.code === 11000) {
        status = 409;
        const field = Object.keys(err.keyPattern || {})[0] || "value";
        message = `That ${field} is already in use`;
    } else if (err?.name === "MulterError") {
        status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (pictures max 4 MB, videos max 14 MB through the server)" : err.code === "LIMIT_UNEXPECTED_FILE" ? "Too many files, or a file of the wrong kind" : err.message;
    } else if (err?.type === "entity.parse.failed") {
        status = 400;
        message = "Invalid JSON body";
    } else if (err?.type === "entity.too.large") {
        status = 413;
        message = "Request body too large";
    } else {
        console.error("Unexpected error:", err);
        if (process.env.NODE_ENV !== "production") message = err?.message || message;
    }

    res.status(status).json({ success: false, statuscode: status, message, ...(extra ? { data: extra } : {}) });
};
