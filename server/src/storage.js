// Storage layer for uploaded media. Everything that touches media files goes through here,
// so moving to cloud storage later (S3 / Cloudinary) means replacing only this file.
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

module.exports = {
  UPLOAD_DIR,
  // Public URL the browser uses. Always goes through the permission-checked /api/media route.
  mediaUrl: (filename) => `/api/media/${filename}`,
  // Delete a stored file (ignore if already gone)
  remove: (filename) => fs.rm(path.join(UPLOAD_DIR, filename), { force: true }, () => {}),
  // Stream a stored file to an Express response (supports seeking / Range requests)
  send: (res, filename) => res.sendFile(path.join(UPLOAD_DIR, filename)),
};
