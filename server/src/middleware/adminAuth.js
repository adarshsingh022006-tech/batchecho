/**
 * Admin API Key middleware protecting alert mutation/import endpoints.
 * Public pharmacist read/sync endpoints (/api/alerts/sync, /api/alerts, /api/verify) remain open.
 */
export function requireAdminKey(req, res, next) {
  const expected = process.env.ADMIN_API_KEY || 'batchecho-admin-2027';
  const provided = req.headers['x-admin-key'];

  if (!provided || provided !== expected) {
    return res.status(401).json({
      error: 'Unauthorized: valid x-admin-key header is required for admin alert operations.',
    });
  }

  return next();
}
