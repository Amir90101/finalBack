// src/utils/response.js

/**
 * Successful response
 */
function ok(res, data, meta = {}, statusCode = 200) {
  return res.status(statusCode).json({ success: true, data, ...meta });
}

/**
 * Created response
 */
function created(res, data) {
  return ok(res, data, {}, 201);
}

/**
 * Error response — uses the error code map for consistent HTTP status codes
 */
function error(res, code, message, details = null) {
  const statusMap = {
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE: 422,
    INTERNAL: 500,
  };
  const status = statusMap[code] || 500;
  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  return res.status(status).json(body);
}

/**
 * Paginated list response
 */
function paginated(res, items, { page, pageSize, total }) {
  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

module.exports = { ok, created, error, paginated };