const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Phones record audio/m4a (sent as audio/mp4 or audio/x-m4a too), browsers audio/webm or audio/mp4.
const TYPES = ['audio/m4a', 'audio/x-m4a', 'audio/mp4', 'audio/aac', 'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const type = file.mimetype.split(';')[0];
    callback(TYPES.includes(type) ? null : new ApiError(400, 'Unsupported audio format'), true);
  },
}).single('audio');

/** Optional "audio" file of a multipart request; JSON requests pass through unchanged. */
module.exports = (req, res, next) => upload(req, res, (error) => {
  next(error?.code === 'LIMIT_FILE_SIZE' ? new ApiError(400, 'Audio message is too long') : error);
});
