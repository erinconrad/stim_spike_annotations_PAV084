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
    // TEMP DIAGNOSTIC (no secrets leaked — types/lengths/flags only). Remove
    // once storage is confirmed working.
    return res.status(401).json({
      error: 'Unauthorized',
      diag: {
        bodyType: typeof req.body,
        sawPassword: 'password' in data,
        sentLen: sent.length,
        envSet: process.env.STUDY_PASSWORD != null,
        envLen: want.length,
        matches: sent === want,
      },
    });
  }

  const allowed = (process.env.ALLOWED_EMAILS || '').split(',').map(e => e.trim().toLowerCase());
  if (!allowed.includes((data.user || '').toLowerCase())) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const filename = `${BLOB_PREFIX}${data.user.replace('@', '_at_')}.json`;
  // Read-write token: the OIDC-managed store connection reserves the BLOB_*
  // names, so the token is supplied via ANNOT_BLOB_RW_TOKEN (a name we control).
  // Falls back to BLOB_READ_WRITE_TOKEN if that ever becomes available.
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
    // TEMP DIAGNOSTIC — surface the real Blob error (no secret leaked; we only
    // report whether a token was present and its prefix/length). Remove once
    // storage is confirmed working.
    console.error('DIAG blob_put_failed:', String(err && err.message || err), {
      annotTokenSet: process.env.ANNOT_BLOB_RW_TOKEN != null,
      fallbackTokenSet: process.env.BLOB_READ_WRITE_TOKEN != null,
      tokenLen: token ? token.length : 0,
      tokenPrefix: token ? token.slice(0, 12) : null,
    });
    return res.status(500).json({
      error: 'blob_put_failed',
      message: String(err && err.message || err),
      diag: {
        annotTokenSet: process.env.ANNOT_BLOB_RW_TOKEN != null,
        fallbackTokenSet: process.env.BLOB_READ_WRITE_TOKEN != null,
        tokenLen: token ? token.length : 0,
        tokenPrefix: token ? token.slice(0, 12) : null,
      },
    });
  }

  return res.status(200).json({ success: true });
};
