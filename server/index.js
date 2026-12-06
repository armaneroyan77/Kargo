// Սերվերի մեկնարկ. env, Mongo, migration, index-ներ, հետո listen։
// Հավելվածը ինքը (route-եր, middleware) app.js-ում է
require('dotenv').config();

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI-ն նշված չէ։ Ստեղծեք .env ֆայլ (տես .env.example)');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET-ը նշված չէ։ Ավելացրեք այն .env ֆայլում (տես .env.example)');
  process.exit(1);
}

const mongoose = require('mongoose');
const app = require('./app');
const { migrate, syncIndexes } = require('./migrate');

const PORT = process.env.PORT || 3000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(migrate)
  .then(syncIndexes)
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
