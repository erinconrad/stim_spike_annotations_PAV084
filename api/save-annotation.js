const { put } = require('@vercel/blob');

// Namespace so PAV084 annotations never collide with another dataset's, even
// if this deploys to the same Vercel Blob store as another annotator.
const BLOB_PREFIX = 'annotations_PAV084/';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Robust body parse: Vercel usually auto-parses JSON, but if the body arrives
  // as a raw string (or not parsed), req.body.password would be undefined.
  let data = req.body;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch (e) { data = {}; }
  }
  if (!data || typeof data !== 'object') data = {};

  const sent = (data.password ?? '').toString().trim();
  const want = (process.env.STUDY_PASSWORD ?? '').toString().trim();
  if (sent !== want) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const allowed = (process.env.ALLOWED_EMAILS || '').split(',').map(e => e.trim().toLowerCase());
  if (!allowed.includes((data.user || '').toLowerCase())) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const filename = `${BLOB_PREFIX}${data.user.replace('@', '_at_')}.json`;
  // Read-write token for the connected public Blob store. The store connection
  // creates ANNOTBLOB_READ_WRITE_TOKEN (custom prefix, since the default BLOB_*
  // names were already taken); the older names are kept as fallbacks.
  const token = process.env.ANNOTBLOB_READ_WRITE_TOKEN
             || process.env.ANNOT_BLOB_RW_TOKEN
             || process.env.BLOB_READ_WRITE_TOKEN;
  try {
    await put(filename, JSON.stringify({ ...data, savedAt: new Date().toISOString() }), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      token,
    });
  } catch (err) {
    console.error('save-annotation blob put failed:', String(err && err.message || err));
    return res.status(500).json({ error: 'save_failed' });
  }

  return res.status(200).json({ success: true });
};
