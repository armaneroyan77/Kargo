import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import { api, models, createUser, createAdmin, createListing, validListing, auth, publicListingIds } from './helpers.js';

const cjsRequire = createRequire(import.meta.url);
const { MESSAGES } = cjsRequire('../messages.js');

describe('Listings', () => {
  it('create requires login → 401', async () => {
    const res = await api().post('/api/listings').send(validListing());
    expect(res.status).toBe(401);
  });

  it('create OK', async () => {
    const { token, user } = await createUser();
    const res = await api().post('/api/listings').set(auth(token)).send(validListing());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: validListing().title,
      owner: user.id,
      ownerName: user.name,
      status: 'active',
      hidden: false,
    });
    expect(await publicListingIds()).toContain(res.body._id);
  });

  it('validation error (short title) → 400', async () => {
    const { token } = await createUser();
    const res = await api()
      .post('/api/listings')
      .set(auth(token))
      .send(validListing({ title: 'ab' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('daily limit → 429 on the 4th', async () => {
    const { token } = await createUser();
    for (let i = 1; i <= 3; i++) await createListing(token, { title: `Հայտարարություն ${i}` });
    const res = await api()
      .post('/api/listings')
      .set(auth(token))
      .send(validListing({ title: 'Չորրորդը' }));
    expect(res.status).toBe(429);
    expect(res.body.error).toBeTruthy();
  });

  it('only the owner can edit/delete (403 for others)', async () => {
    const owner = await createUser();
    const other = await createUser();
    const listing = await createListing(owner.token);

    const edit = await api()
      .put(`/api/listings/${listing._id}`)
      .set(auth(other.token))
      .send(validListing({ title: 'Hacked title' }));
    expect(edit.status).toBe(403);
    const status = await api().patch(`/api/listings/${listing._id}/status`).set(auth(other.token)).send({ action: 'close' });
    expect(status.status).toBe(403);
    const del = await api().delete(`/api/listings/${listing._id}`).set(auth(other.token));
    expect(del.status).toBe(403);

    // ոչինչ չի փոխվել
    const after = await api().get(`/api/listings/${listing._id}`);
    expect(after.status).toBe(200);
    expect(after.body.listing.title).toBe(listing.title);

    // տերը կարող է
    const ownEdit = await api()
      .put(`/api/listings/${listing._id}`)
      .set(auth(owner.token))
      .send(validListing({ title: 'Նոր վերնագիր' }));
    expect(ownEdit.status).toBe(200);
    expect(ownEdit.body.title).toBe('Նոր վերնագիր');
    const ownDel = await api().delete(`/api/listings/${listing._id}`).set(auth(owner.token));
    expect(ownDel.status).toBe(200);
    expect((await api().get(`/api/listings/${listing._id}`)).status).toBe(404);
  });

  it('hidden listing: 404 for strangers, visible to owner and admin, not in GET /api/listings', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const admin = await createAdmin();
    const listing = await createListing(owner.token);

    const hide = await api().post(`/api/admin/listings/${listing._id}/hide`).set(auth(admin.token));
    expect(hide.status).toBe(200);

    expect((await api().get(`/api/listings/${listing._id}`)).status).toBe(404); // անանուն
    expect((await api().get(`/api/listings/${listing._id}`).set(auth(stranger.token))).status).toBe(404);

    const asOwner = await api().get(`/api/listings/${listing._id}`).set(auth(owner.token));
    expect(asOwner.status).toBe(200);
    expect(asOwner.body.listing.hidden).toBe(true);
    const asAdmin = await api().get(`/api/listings/${listing._id}`).set(auth(admin.token));
    expect(asAdmin.status).toBe(200);

    expect(await publicListingIds()).not.toContain(listing._id);
    // տիրոջ «Իմ հայտարարությունները»-ում մնում է
    const mine = await api().get('/api/my/listings').set(auth(owner.token));
    expect(mine.body.map((l) => l._id)).toContain(listing._id);
  });
});

describe('Listing price', () => {
  // POST /api/listings, վերադարձնում է պատասխանը
  const post = (token, overrides) => api().post('/api/listings').set(auth(token)).send(validListing(overrides));
  // բազայից (lean՝ առանց սխեմայի default-ների), որ ստուգենք՝ դաշտը իսկապես չկա
  const rawListing = (id) => models().Listing.findById(id).lean();

  it('fixed without price → 400 priceRequired', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'fixed', price: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(MESSAGES.hy.priceRequired);
  });

  it('fixed with price 0 → 400 invalidPrice', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'fixed', price: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(MESSAGES.hy.invalidPrice);
  });

  it('unknown priceType → 400 choosePriceType', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'cheap' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(MESSAGES.hy.choosePriceType);
  });

  it('negotiable with price 5000 → 201, price is not saved', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'negotiable', price: 5000, priceUnit: 'hour' });
    expect(res.status).toBe(201);
    expect(res.body.priceType).toBe('negotiable');
    const doc = await rawListing(res.body._id);
    expect(doc).not.toHaveProperty('price');
    expect(doc).not.toHaveProperty('priceUnit');
  });

  it('free → 201, no price', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'free', price: 100 });
    expect(res.status).toBe(201);
    expect(res.body.priceType).toBe('free');
    const doc = await rawListing(res.body._id);
    expect(doc).not.toHaveProperty('price');
    expect(doc).not.toHaveProperty('priceUnit');
  });

  it('from + hour → 201, saved with priceType and priceUnit', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'from', price: 2500, priceUnit: 'hour' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ priceType: 'from', price: 2500, priceUnit: 'hour' });
    expect(await rawListing(res.body._id)).toMatchObject({ priceType: 'from', price: 2500, priceUnit: 'hour' });
  });

  it('fixed without priceUnit → defaults to job', async () => {
    const { token } = await createUser();
    const res = await post(token, { priceType: 'fixed', price: 3000, priceUnit: undefined });
    expect(res.status).toBe(201);
    expect(res.body.priceUnit).toBe('job');
  });

  it('editing a fixed listing to negotiable removes price and priceUnit', async () => {
    const { token } = await createUser();
    const listing = await createListing(token, { priceType: 'fixed', price: 4000, priceUnit: 'day' });
    expect(await rawListing(listing._id)).toMatchObject({ price: 4000, priceUnit: 'day' });
    // client-ը կարող է ուղարկել ձևում մնացած հին գինը
    const res = await api()
      .put(`/api/listings/${listing._id}`)
      .set(auth(token))
      .send(validListing({ priceType: 'negotiable', price: 4000, priceUnit: 'day' }));
    expect(res.status).toBe(200);
    expect(res.body.priceType).toBe('negotiable');
    const doc = await rawListing(listing._id);
    expect(doc.priceType).toBe('negotiable');
    expect(doc).not.toHaveProperty('price');
    expect(doc).not.toHaveProperty('priceUnit');
  });

  it('priceType missing (old client) → treated as negotiable', async () => {
    const { token } = await createUser();
    const body = validListing({ price: 7000 });
    delete body.priceType;
    delete body.priceUnit;
    const res = await api().post('/api/listings').set(auth(token)).send(body);
    expect(res.status).toBe(201);
    expect(res.body.priceType).toBe('negotiable');
    expect(await rawListing(res.body._id)).not.toHaveProperty('price');
  });
});

describe('Migration: priceType', () => {
  it('number > 0 → fixed/job, 0 → free, empty → negotiable', async () => {
    const { user } = await createUser();
    const { Listing } = models();
    const owner = Listing.castObject({ owner: user.id }).owner; // ObjectId
    const base = { owner, ownerName: 'x', type: 'offer', category: 'labor', title: 'Հին', phone: '+374 91 123456' };
    // հին փաստաթղթեր՝ առանց priceType (ուղիղ collection-ով, որ սխեմայի default-ը չաշխատի)
    const { insertedIds } = await Listing.collection.insertMany([{ ...base, price: 3000 }, { ...base, price: 0 }, { ...base }]);
    await cjsRequire('../migrate').migrate();
    const [fixed, free, negotiable] = await Promise.all(Object.values(insertedIds).map((id) => Listing.findById(id).lean()));
    expect(fixed).toMatchObject({ priceType: 'fixed', price: 3000, priceUnit: 'job' });
    expect(free.priceType).toBe('free');
    expect(free).not.toHaveProperty('price');
    expect(negotiable.priceType).toBe('negotiable');
    expect(negotiable).not.toHaveProperty('price');
  });
});
