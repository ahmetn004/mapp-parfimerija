const router = require('express').Router();
const optionalAuthenticate = require('../middleware/optionalAuthenticate');
const authenticate = require('../middleware/authenticate');
const uploadAudio = require('../middleware/uploadAudio');
const validate = require('../middleware/validate');
const c = require('../controllers/apiController');
const s = require('../validators/schemas');

router.post('/', optionalAuthenticate, validate({ body: s.recommendations, query: s.empty, params: s.empty }), c('recommend'));
router.post('/chat', uploadAudio, validate({ body: s.advisorChat, query: s.empty, params: s.empty }), c('advisorChat'));
router.get('/history', authenticate, validate({ body: s.empty, query: s.empty, params: s.empty }), c('recommendationHistory'));

module.exports = router;
