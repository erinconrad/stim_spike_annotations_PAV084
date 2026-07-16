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
  await put(filename, JSON.stringify({ ...data, savedAt: new Date().toISOString() }), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
  });

  return res.status(200).json({ success: true });
};
