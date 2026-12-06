// Թեստերի միջավայր. in-memory MongoDB, թեստային env։
// Իրական բազային (.env-ի MONGODB_URI) թեստերը երբեք չեն դիմում. .env-ը չի բեռնվում,
// իսկ MONGODB_URI-ն ջնջվում է, որ պատահաբար էլ չօգտագործվի
import { beforeAll, afterEach, afterAll } from 'vitest';
import { createRequire } from 'module';
import { MongoMemoryServer } from 'mongodb-memory-server';

const cjsRequire = createRequire(import.meta.url);

// env-ը պետք է նշված լինի app-ը require անելուց ԱՌԱՋ (մոդուլները կարդում են այն բեռնվելիս)
delete process.env.MONGODB_URI;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'kargo-test-secret-not-for-production';
process.env.SUPPORT_CONTACT = '';
process.env.MAX_LISTINGS_PER_DAY = '3';
process.env.MAX_REPORTS_PER_DAY = '10';
// IP-ի սահմանաչափերը թեստերում մեծ են, որ թեստերը չարգելափակվեն
// (ratelimit.test.js-ը ստուգում է իրական լռելյայն արժեքը)
process.env.RATE_LIMIT_LOGIN = '100000';
process.env.RATE_LIMIT_REGISTER = '100000';
process.env.RATE_LIMIT_PASSWORD_RESET = '100000';
process.env.RATE_LIMIT_API = '100000';

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  // լրացուցիչ ապահովություն. միայն տեղական in-memory սերվեր
  if (!uri.startsWith('mongodb://127.0.0.1:')) throw new Error(`Unexpected test DB URI: ${uri}`);
  const mongoose = cjsRequire('mongoose');
  await mongoose.connect(uri, { dbName: 'kargo-test' });
  // unique index-ները (email, բողոքներ) պետք է պատրաստ լինեն մինչև թեստերը
  const models = cjsRequire('../models');
  await Promise.all([models.User, models.Listing, models.Comment, models.Report].map((m) => m.init()));
});

// ամեն թեստից հետո մաքրում ենք տվյալները (index-ները մնում են)
afterEach(async () => {
  const mongoose = cjsRequire('mongoose');
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  const mongoose = cjsRequire('mongoose');
  await mongoose.disconnect();
  await mongod?.stop();
});
