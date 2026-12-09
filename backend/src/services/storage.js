import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http.js';

let configured = false;
function ensure() {
  if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
    throw new HttpError(503, 'File uploads are not configured on the server.');
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    });
    configured = true;
  }
}

// PDFs go up as "raw" so they download without the PDF-delivery setting on free accounts.
export function uploadBuffer(buffer, { kind, mimetype }) {
  ensure();
  const resourceType = mimetype === 'application/pdf' ? 'raw' : 'image';
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `PrimeFit/${kind}`, resource_type: resourceType },
      (err, result) => (err ? reject(new HttpError(502, `Upload failed: ${err.message}`)) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export async function deleteAsset(publicId, resourceType) {
  ensure();
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType || 'image' });
}
