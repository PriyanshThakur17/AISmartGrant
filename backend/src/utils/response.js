/**
 * Consistent JSON response helpers.
 */
const success = (res, data, status = 200, meta) => {
  const body = { data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
};

const error = (res, code, message, status = 400, details) => {
  const body = { error: { code, message } };
  if (details) body.error.details = details;
  return res.status(status).json(body);
};

module.exports = { success, error };
