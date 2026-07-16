# TempStreamer API

A lightweight, 100% free serverless API for uploading and deleting files on Vercel using `@vercel/blob`. It includes built-in Bearer Token authentication and CORS headers, making it easy to stream files or trigger deletions from external clients/platforms without CORS issues or storage costs.

---

## ⚡ Features

- **Free Temporary Storage**: Utilizes the Vercel Blob free tier (1 GB storage, 10 GB bandwidth/month).
- **Secure by Default**: Simple Bearer Token authentication ensures only authorized users can upload/delete.
- **CORS Enabled**: Includes proper preflight checks and `Access-Control-Allow-Origin: *` headers on all endpoints.
- **Multiple Upload Methods**: Supports uploading files via standard `multipart/form-data` (browser forms, Postman) and raw binary body streams.
- **Zero Overhead**: Written with pure Node.js Vercel Serverless Functions (ES modules) with no heavy frameworks.

---

## 🛠️ Setup & Configuration

### 1. Set Up Vercel Blob Storage
1. Go to your **[Vercel Dashboard](https://vercel.com)**.
2. Select your project (or create a new one).
3. Click on the **Storage** tab at the top.
4. Click **Create Database** and select **Blob**.
5. Accept the terms and click **Create**.
6. Once created, Vercel will automatically generate the required environment variables (specifically `BLOB_READ_WRITE_TOKEN`).

### 2. Configure Environment Variables
Create a `.env` file in the root of your project:
```bash
# Vercel Blob token (Copy this from your Vercel Storage settings)
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."

# Secret Bearer key to authorize uploads and deletions (Create a secure string)
API_SECRET_KEY="your-super-secret-api-key"
```

---

## 💻 Local Development & Testing

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the project locally using the Vercel CLI (which emulates the serverless environment):
   ```bash
   npx vercel dev
   ```
   *Note: If it's your first time, you may need to run `npx vercel link` to connect to your Vercel project and pull your environment variables.*

---

## 📡 API Endpoint Reference

All requests must include the API key in the headers:
```http
Authorization: Bearer <API_SECRET_KEY>
```

### 1. Upload File (`POST /api/upload`)

Accepts files via `multipart/form-data` or as a raw body stream.

#### Option A: Multipart Form Data
- **Header**: `Content-Type: multipart/form-data`
- **Body**: Standard form-data with the file under any key.
- **Example (cURL)**:
  ```bash
  curl -X POST http://localhost:3000/api/upload \
    -H "Authorization: Bearer your-super-secret-api-key" \
    -F "file=@/path/to/local/file.jpg"
  ```

#### Option B: Raw Binary Body Stream
- **Header**: `Content-Type: <mime-type>` (e.g., `image/png`, `video/mp4`)
- **Header (Optional)**: `X-Filename: custom-name.png` (or query param `?filename=custom-name.png`)
- **Body**: Raw file binary.
- **Example (cURL)**:
  ```bash
  curl -X POST "http://localhost:3000/api/upload?filename=portrait.jpg" \
    -H "Authorization: Bearer your-super-secret-api-key" \
    -H "Content-Type: image/jpeg" \
    --data-binary "@/path/to/local/file.jpg"
  ```

#### JSON Response:
```json
{
  "url": "https://xyz.public.blob.vercel-storage.com/portrait-xyz.jpg",
  "pathname": "portrait.jpg",
  "downloadUrl": "https://xyz.public.blob.vercel-storage.com/portrait-xyz.jpg?download=1"
}
```

---

### 2. Delete File (`DELETE /api/delete`)

Deletes a file from the blob store.

- **Header**: `Content-Type: application/json`
- **Body**:
  ```json
  {
    "url": "https://xyz.public.blob.vercel-storage.com/portrait-xyz.jpg"
  }
  ```
  *(or pass `"pathname": "portrait.jpg"`)*
- **Example (cURL)**:
  ```bash
  curl -X DELETE http://localhost:3000/api/delete \
    -H "Authorization: Bearer your-super-secret-api-key" \
    -H "Content-Type: application/json" \
    -d '{"url": "https://xyz.public.blob.vercel-storage.com/portrait-xyz.jpg"}'
  ```

#### JSON Response:
```json
{
  "success": true,
  "message": "File deleted successfully"
}
```

---

## 🔒 Security & Limits

- **Authentication**: Ensure `API_SECRET_KEY` is long and random. If the endpoint is hit without a valid token, it returns `401 Unauthorized` immediately before processing files.
- **Free Payload Limits**: Serverless functions on the Vercel Hobby plan have a maximum request payload size of **4.5 MB**. Uploading files larger than this directly through this serverless API endpoint will return a payload limit error. For larger files, consider using direct client-side uploads via Vercel Blob client tokens.
