import jwt from "jsonwebtoken";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import User from "../models/user.model.js";

const readToken = (req) =>
    req.cookies?.accessToken || req.header("Authorization")?.replace(/^Bearer\s+/i, "") || null;

const loadUser = async (token) => {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    const user = await User.findById(decoded._id);
    if (!user || !user.isVerified || !user.isApproved) return null;
    return user;
};

export const verifyJWT = asyncHandler(async (req, res, next) => {
    const token = readToken(req);
    if (!token) throw new ApiError(401, "Unauthorized request");
    let user;
    try {
        user = await loadUser(token);
    } catch {
        throw new ApiError(401, "Session expired or invalid");
    }
    if (!user) throw new ApiError(401, "Invalid session");
    req.user = user;
    res.set("Cache-Control", "no-store"); // private data is never kept by browsers or proxies
    next();
});

// Authorization: restrict a route to certain roles, e.g. authorize("admin")
export const authorize = (...roles) => (req, res, next) => {
    if (!req.user) return next(new ApiError(401, "Unauthorized request"));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, "You do not have permission to do this"));
    next();
};

export default verifyJWT;
