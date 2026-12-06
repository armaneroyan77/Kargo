import { describe, it, expect } from 'vitest';
import { api, createUser, createAdmin, createListing, validListing, auth, publicListingIds } from './helpers.js';

describe('Listings', () => {
  it('create requires login → 401', async () => {
    const res = await api().post('/api/listings').send(validListing());
    expect(res.status).toBe(401);
  });

  it('create OK', async () => {
    const { token, user } = await createUser();
    const res = await api().post('/api/listings').set(auth(token)).send(validListing());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: validListing().title, owner: user.id, ownerName: user.name, status: 'active', hidden: false });
    expect(await publicListingIds()).toContain(res.body._id);
  });

  it('validation error (short title) → 400', async () => {
    const { token } = await createUser();
    const res = await api().post('/api/listings').set(auth(token)).send(validListing({ title: 'ab' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('daily limit → 429 on the 4th', async () => {
    const { token } = await createUser();
    for (let i = 1; i <= 3; i++) await createListing(token, { title: `Հայտարարություն ${i}` });
    const res = await api().post('/api/listings').set(auth(token)).send(validListing({ title: 'Չորրորդը' }));
    expect(res.status).toBe(429);
    expect(res.body.error).toBeTruthy();
  });

  it('only the owner can edit/delete (403 for others)', async () => {
    const owner = await createUser();
    const other = await createUser();
    const listing = await createListing(owner.token);

    const edit = await api().put(`/api/listings/${listing._id}`).set(auth(other.token)).send(validListing({ title: 'Hacked title' }));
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
    const ownEdit = await api().put(`/api/listings/${listing._id}`).set(auth(owner.token)).send(validListing({ title: 'Նոր վերնագիր' }));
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
