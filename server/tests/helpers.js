// Թեստերի օգնական ֆունկցիաներ
import { createRequire } from 'module';
import supertest from 'supertest';

const cjsRequire = createRequire(import.meta.url);
// app-ը բեռնում ենք միայն առաջին կանչի ժամանակ, որ setup-ի env-ը արդեն նշված լինի
export const api = () => supertest(cjsRequire('../app'));
export const models = () => cjsRequire('../models');

export const PASSWORD = 'secret123';
let counter = 0;

// գրանցում է նոր օգտատեր API-ով. վերադարձնում է { token, user, email }
export async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}-${Date.now()}@example.com`,
    password: PASSWORD,
    phone: '+374 91 123456',
    region: 'yerevan',
    city: 'Երևան',
    ...overrides,
  };
  const res = await api().post('/api/register').send(body);
  if (res.status !== 201) throw new Error(`createUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, email: body.email };
}

export const loginAs = (email, password = PASSWORD) => api().post('/api/login').send({ email, password });

// ադմին դարձնել անմիջապես բազայում (ինչպես `npm run admin -- grant`)
export async function makeAdmin(user) {
  await models().User.updateOne({ _id: user.id }, { $set: { isAdmin: true } });
}

export async function createAdmin() {
  const u = await createUser();
  await makeAdmin(u.user);
  return u;
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export const validListing = (overrides = {}) => ({
  type: 'offer',
  category: 'labor',
  title: 'Կօգնեմ տեղափոխությանը',
  description: 'Թեստային հայտարարություն',
  region: 'yerevan',
  city: 'Երևան',
  phone: '+374 91 123456',
  priceType: 'fixed',
  price: 5000,
  priceUnit: 'job',
  ...overrides,
});

export async function createListing(token, overrides = {}) {
  const res = await api().post('/api/listings').set(auth(token)).send(validListing(overrides));
  if (res.status !== 201) throw new Error(`createListing failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

// id-ները GET /api/listings-ի հանրային ցուցակում
export async function publicListingIds() {
  const res = await api().get('/api/listings');
  return res.body.items.map((l) => l._id);
}
