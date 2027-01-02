// Storage layer for audio/video, backed by Cloudinary. Everything that touches media goes through here.
// Files are uploaded as "authenticated", so they open only with a URL signed by this server.
const { v2: cloudinary } = require('cloudinary');
const crypto = require('crypto');
const { Readable } = require('stream');

if (!process.env.CLOUDINARY_URL) {
  console.error('CLOUDINARY_URL is missing. Add it to server/.env');
  process.exit(1);
}
cloudinary.config({ secure: true }); // credentials are read from CLOUDINARY_URL

const FOLDER = 'voices-of-heritage';
const OPTS = { resource_type: 'video', type: 'authenticated' }; // Cloudinary treats audio as "video"

// Stored names look like "<uuid>.<format>"
const split = (name) => {
  const dot = name.lastIndexOf('.');
  return { publicId: `${FOLDER}/${name.slice(0, dot)}`, format: name.slice(dot + 1) };
};

const signedUrl = (name) => {
  const { publicId, format } = split(name);
  return cloudinary.url(publicId, { ...OPTS, format, sign_url: true });
};

// A still image from the video (25% in), 640x360, signed like the video itself
const thumbUrl = (name) => {
  const { publicId } = split(name);
  return cloudinary.url(publicId, {
    ...OPTS, format: 'jpg', sign_url: true,
    transformation: [{ start_offset: '25p', width: 640, height: 360, crop: 'fill', gravity: 'auto' }],
  });
};

module.exports = {
  thumbUrl,
  // Upload a local temp file; returns the stored name and the length in seconds (if known)
  async uploadInfo(filePath) {
    const id = crypto.randomUUID();
    const result = await cloudinary.uploader.upload(filePath, { ...OPTS, public_id: `${FOLDER}/${id}`, timeout: 600000 });
    return { name: `${id}.${result.format}`, duration: result.duration ? Math.round(result.duration) : null };
  },

  // Same, but returns only the name to keep in the database
  async upload(filePath) {
    return (await module.exports.uploadInfo(filePath)).name;
  },

  // URL the browser uses. Always goes through the permission-checked /api/media route.
  mediaUrl: (name) => `/api/media/${name}`,

  async remove(name) {
    try {
      await cloudinary.uploader.destroy(split(name).publicId, { ...OPTS, invalidate: true });
    } catch (e) {
      console.error('Could not delete media', name, e.message);
    }
  },

  // Published files redirect to Cloudinary (fast). Unpublished files are streamed through
  // this server, so their Cloudinary URL is never revealed.
  async send(req, res, name, isPublic) {
    if (isPublic) return res.redirect(302, signedUrl(name));

    const upstream = await fetch(signedUrl(name), req.headers.range ? { headers: { Range: req.headers.range } } : {});
    if (!upstream.ok) return res.status(404).json({ error: 'File not found' });
    res.status(upstream.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const v = upstream.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    res.setHeader('Cache-Control', 'private, no-store');
    Readable.fromWeb(upstream.body).on('error', () => res.destroy()).pipe(res);
  },
};
