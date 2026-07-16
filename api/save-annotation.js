const { put } = require('@vercel/blob');

// Namespace so PAV084 annotations never collide with another dataset's, even
// if this deploys to the same Vercel Blob store as another annotator.
const BLOB_PREFIX = 'annotations_PAV084/';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const data = req.body;

  if (data.password !== process.env.STUDY_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const allowed = (process.env.ALLOWED_EMAILS || '').split(',').map(e => e.trim().toLowerCase());
  if (!allowed.includes((data.user || '').toLowerCase())) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const filename = `${BLOB_PREFIX}${data.user.replace('@', '_at_')}.json`;
  // Read-write token: the OIDC-managed store connection reserves the BLOB_*
  // names, so the token is supplied via ANNOT_BLOB_RW_TOKEN (a name we control).
  // Falls back to BLOB_READ_WRITE_TOKEN if that ever becomes available.
  await put(filename, JSON.stringify({ ...data, savedAt: new Date().toISOString() }), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    token: process.env.ANNOT_BLOB_RW_TOKEN || process.env.BLOB_READ_WRITE_TOKEN,
  });

  return res.status(200).json({ success: true });
};
