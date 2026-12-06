// Express հավելվածը՝ middleware, route-եր, frontend, սխալների մշակում։
// Mongo-ին չի միանում և չի լսում port-ը (դա index.js-ում է)
const path = require('path');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { i18n } = require('./messages');
const { envInt } = require('./utils/common');

const app = express();
// Render-ում հավելվածը proxy-ի հետևում է. 1՝ որ req.ip-ն լինի իրական client-ի IP-ն, ոչ թե proxy-ինը
app.set('trust proxy', 1);
app.use(i18n);
app.use(express.json({ limit: '1mb' })); // avatar-ի համար

// ---------- brute-force-ի դեմ սահմանաչափեր (ըստ IP-ի) ----------
const MIN_MS = 60 * 1000;
const limiter = (max, windowMs) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // նույն { error } ձևը, ինչ մնացած սխալներինը, թարգմանված
    handler: (req, res, next, options) => res.status(options.statusCode).json({ error: req.t('tooManyRequests') }),
  });
const LIMITED_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];
app.post('/api/login', limiter(envInt('RATE_LIMIT_LOGIN', 10), 15 * MIN_MS));
app.post('/api/register', limiter(envInt('RATE_LIMIT_REGISTER', 5), 60 * MIN_MS));
app.post('/api/forgot-password', limiter(envInt('RATE_LIMIT_PASSWORD_RESET', 5), 60 * MIN_MS));
app.post('/api/reset-password', limiter(envInt('RATE_LIMIT_PASSWORD_RESET', 5), 60 * MIN_MS));
// մնացած բոլոր /api հարցումները՝ մեծ, ընդհանուր սահմանաչափ (վերևի ուղիները այստեղ չեն հաշվվում)
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * MIN_MS,
    limit: envInt('RATE_LIMIT_API', 300),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method === 'POST' && LIMITED_PATHS.includes(req.path),
    handler: (req, res, next, options) => res.status(options.statusCode).json({ error: req.t('tooManyRequests') }),
  })
);

// ---------- API route-եր (նույն հերթականությամբ, ինչ նախկինում) ----------
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/profile'));
app.use('/api', require('./routes/listings'));
app.use('/api', require('./routes/reports'));
app.use('/api', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---------- React frontend (production build) ----------
const distPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(distPath));
app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(distPath, 'index.html')));

// ---------- սխալների մշակում ----------
// Express-ը սխալների handler-ը ճանաչում է միայն 4 արգումենտով, ուստի next-ը պետք է մնա
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: req.t('invalidAvatar') });
  // Mongoose-ի սխեմայի սխալ (մի սահման, որը վերևում բաց ենք թողել)՝ 400, ոչ թե 500
  if (err.name === 'ValidationError') return res.status(400).json({ error: req.t('invalidData') });
  console.error(err);
  res.status(500).json({ error: req.t('serverError') });
});

module.exports = app;
