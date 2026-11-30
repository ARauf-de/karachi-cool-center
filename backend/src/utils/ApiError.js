class ApiError extends Error {
    constructor(statusCode, message, errors = [], extra = null) {
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.errors = errors;
        this.extra = extra; // e.g. { retryAfter: 42 }
        this.success = false;
        Error.captureStackTrace(this, this.constructor);
    }
}
export default ApiError;
