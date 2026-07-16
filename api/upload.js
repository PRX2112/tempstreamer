import { put } from '@vercel/blob';
import Busboy from 'busboy';

// Disable default bodyParser to allow streaming requests directly to @vercel/blob
export const config = {
  api: {
    bodyParser: false,
  },
};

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
  if (req.method !== 'POST') {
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

  // Determine request content type
  const contentType = req.headers['content-type'] || '';

  try {
    let blob;

    if (contentType.includes('multipart/form-data')) {
      // Handle file upload via multipart/form-data
      blob = await handleMultipartUpload(req);
    } else {
      // Handle file upload via raw binary body stream
      blob = await handleRawStreamUpload(req);
    }

    // Return the required JSON response
    return res.status(200).json({
      url: blob.url,
      pathname: blob.pathname,
      downloadUrl: blob.downloadUrl,
    });
  } catch (error) {
    console.error('Upload Error:', error);
    return res.status(error.status || 400).json({
      error: error.message || 'Bad Request: Failed to upload file.',
    });
  }
}

/**
 * Parses multipart/form-data stream using busboy and uploads directly to Vercel Blob.
 */
function handleMultipartUpload(req) {
  return new Promise((resolve, reject) => {
    const busboy = Busboy({ headers: req.headers });
    let fileUploaded = false;
    let uploadPromise = null;

    busboy.on('file', (fieldname, fileStream, info) => {
      fileUploaded = true;
      const { filename, mimeType } = info;

      // Stream the file stream straight to Vercel Blob
      uploadPromise = put(filename, fileStream, {
        access: 'public',
        contentType: mimeType,
      })
        .then((blob) => resolve(blob))
        .catch((err) => reject(err));
    });

    busboy.on('error', (err) => {
      reject(err);
    });

    busboy.on('finish', () => {
      if (!fileUploaded) {
        reject(new Error('No file uploaded in the multipart form data.'));
      }
    });

    req.pipe(busboy);
  });
}

/**
 * Uploads a raw binary body stream directly to Vercel Blob.
 */
async function handleRawStreamUpload(req) {
  // Extract filename from custom x-filename header or search query param
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let filename = req.headers['x-filename'] || url.searchParams.get('filename');

  if (!filename) {
    const contentType = req.headers['content-type'] || 'application/octet-stream';
    const ext = contentType.split('/')[1] || 'bin';
    filename = `upload-${Date.now()}.${ext}`;
  }

  const contentType = req.headers['content-type'] || 'application/octet-stream';

  // Upload the request stream directly
  return await put(filename, req, {
    access: 'public',
    contentType: contentType,
  });
}
