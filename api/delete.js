import { del } from '@vercel/blob';

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,DELETE,PATCH,POST,PUT,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');
}

export default async function handler(req, res) {
  // Apply CORS headers
  setCorsHeaders(res);

  // Handle preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Reject unsupported methods
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // 1. Guardrail: Verify Vercel Blob token is configured
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(500).json({
      error: 'Internal Server Error: BLOB_READ_WRITE_TOKEN is not configured on the server.',
    });
  }

  // 2. Guardrail: Verify API secret key is configured
  const apiSecretKey = process.env.API_SECRET_KEY;
  if (!apiSecretKey) {
    return res.status(500).json({
      error: 'Internal Server Error: API_SECRET_KEY is not configured on the server.',
    });
  }

  // 3. Security: Authenticate Request via Bearer Token
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing Authorization Bearer token.' });
  }

  const token = authHeader.substring(7).trim();
  if (token !== apiSecretKey) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API secret key.' });
  }

  // Parse body safely
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      return res.status(400).json({ error: 'Bad Request: Invalid JSON body.' });
    }
  }

  const target = body?.url || body?.pathname;
  if (!target) {
    return res.status(400).json({
      error: 'Bad Request: Missing "url" or "pathname" in request body.',
    });
  }

  try {
    // Delete the file using the SDK's del() API
    await del(target);

    return res.status(200).json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    console.error('Delete Error:', error);
    return res.status(error.status || 500).json({
      error: error.message || 'Internal Server Error: Failed to delete file.',
    });
  }
}
