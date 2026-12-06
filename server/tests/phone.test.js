import { describe, it, expect } from 'vitest';
import { api, models, createUser, createAdmin, createListing, auth } from './helpers.js';

// յուրահատուկ համար, որ պատասխանի ամբողջ JSON-ում փնտրենք
const PHONE = '+374 77 987654';
const DIGITS = '987654';

async function setup() {
  const owner = await createUser();
  const stranger = await createUser();
  const listing = await createListing(owner.token, { phone: PHONE });
  return { owner, stranger, listing };
}
const getPhone = (id, token) => {
  const req = api().get(`/api/listings/${id}/phone`);
  return token ? req.set(auth(token)) : req;
};

describe('Phone is not leaked', () => {
  it('GET /api/listings, /api/listings/:id and /api/users/:id do not contain the phone', async () => {
    const { owner, listing } = await setup();

    const list = await api().get('/api/listings');
    expect(list.status).toBe(200);
    expect(list.body.items.map((l) => l._id)).toContain(listing._id);
    expect(list.body.items[0]).not.toHaveProperty('phone');
    expect(JSON.stringify(list.body)).not.toContain(DIGITS);

    // նույնիսկ տիրոջ token-ով
    const detail = await api().get(`/api/listings/${listing._id}`).set(auth(owner.token));
    expect(detail.status).toBe(200);
    expect(detail.body.listing).not.toHaveProperty('phone');
    expect(JSON.stringify(detail.body)).not.toContain(DIGITS);

    const profile = await api().get(`/api/users/${owner.user.id}`);
    expect(profile.status).toBe(200);
    expect(profile.body.listings).toHaveLength(1);
    expect(JSON.stringify(profile.body)).not.toContain(DIGITS);
  });

  it("the owner's own data still includes the phone", async () => {
    const { owner, listing } = await setup();
    expect(listing.phone).toBe(PHONE); // POST-ի պատասխան
    const mine = await api().get('/api/my/listings').set(auth(owner.token));
    expect(mine.body[0].phone).toBe(PHONE);
  });
});

describe('GET /api/listings/:id/phone', () => {
  it('requires login → 401', async () => {
    const { listing } = await setup();
    expect((await getPhone(listing._id)).status).toBe(401);
  });

  it('returns { phone } for a visible listing', async () => {
    const { stranger, listing } = await setup();
    const res = await getPhone(listing._id, stranger.token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ phone: PHONE });
  });

  it('unknown or invalid id → 404', async () => {
    const { stranger } = await setup();
    expect((await getPhone('000000000000000000000000', stranger.token)).status).toBe(404);
    expect((await getPhone('bad-id', stranger.token)).status).toBe(404);
  });

  it('hidden listing: 404 for strangers, allowed for owner and admin', async () => {
    const { owner, stranger, listing } = await setup();
    const admin = await createAdmin();
    await api().post(`/api/admin/listings/${listing._id}/hide`).set(auth(admin.token)).expect(200);

    expect((await getPhone(listing._id, stranger.token)).status).toBe(404);
    expect((await getPhone(listing._id, owner.token)).body).toEqual({ phone: PHONE });
    expect((await getPhone(listing._id, admin.token)).body).toEqual({ phone: PHONE });
  });

  it("banned owner's listing: 404 for strangers, allowed for admin", async () => {
    const { owner, stranger, listing } = await setup();
    const admin = await createAdmin();
    await api().post(`/api/admin/users/${owner.user.id}/ban`).set(auth(admin.token)).send({}).expect(200);

    expect((await getPhone(listing._id, stranger.token)).status).toBe(404);
    expect((await getPhone(listing._id, admin.token)).status).toBe(200);
  });

  it('closed listing: 403 for strangers, allowed for owner', async () => {
    const { owner, stranger, listing } = await setup();
    await api().patch(`/api/listings/${listing._id}/status`).set(auth(owner.token)).send({ action: 'close' }).expect(200);

    const res = await getPhone(listing._id, stranger.token);
    expect(res.status).toBe(403);
    expect(res.body.error).toBeTruthy();
    expect((await getPhone(listing._id, owner.token)).body).toEqual({ phone: PHONE });
  });

  it('expired listing: 403 for strangers, allowed for owner', async () => {
    const { owner, stranger, listing } = await setup();
    await models().Listing.updateOne({ _id: listing._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    expect((await getPhone(listing._id, stranger.token)).status).toBe(403);
    expect((await getPhone(listing._id, owner.token)).status).toBe(200);
  });

  it('is rate limited per user: the 31st request in an hour → 429', async () => {
    const { stranger, listing } = await setup();
    for (let i = 1; i <= 30; i++) {
      const res = await getPhone(listing._id, stranger.token);
      expect(res.status, `request ${i}`).toBe(200);
    }
    const blocked = await getPhone(listing._id, stranger.token).set('Accept-Language', 'en');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ error: 'Too many attempts. Please try again later' });
    // սահմանաչափը ըստ օգտատիրոջ է. ուրիշ օգտատերը (նույն IP-ից) դեռ կարող է
    const other = await createUser();
    expect((await getPhone(listing._id, other.token)).status).toBe(200);
  });
});
