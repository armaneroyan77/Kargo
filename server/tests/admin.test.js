import { describe, it, expect } from 'vitest';
import { api, createUser, createAdmin, createListing, auth, publicListingIds } from './helpers.js';

describe('Admin', () => {
  it('non-admin gets 403 on /api/admin/reports', async () => {
    const { token } = await createUser();
    const res = await api().get('/api/admin/reports').set(auth(token));
    expect(res.status).toBe(403);
  });

  it('admin can hide and restore a listing', async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const listing = await createListing(owner.token);

    expect((await api().get('/api/admin/reports').set(auth(admin.token))).status).toBe(200);

    expect((await api().post(`/api/admin/listings/${listing._id}/hide`).set(auth(admin.token))).status).toBe(200);
    expect(await publicListingIds()).not.toContain(listing._id);
    const moderated = await api().get('/api/admin/moderated').set(auth(admin.token));
    expect(moderated.body.hiddenListings.map((l) => l._id)).toContain(listing._id);

    expect((await api().post(`/api/admin/listings/${listing._id}/restore`).set(auth(admin.token))).status).toBe(200);
    expect(await publicListingIds()).toContain(listing._id);
    expect((await api().get(`/api/listings/${listing._id}`)).status).toBe(200);
  });

  it('admin can ban: the user token stops working (401) and their listings disappear', async () => {
    const admin = await createAdmin();
    const victim = await createUser();
    const listing = await createListing(victim.token);
    expect(await publicListingIds()).toContain(listing._id);

    const ban = await api().post(`/api/admin/users/${victim.user.id}/ban`).set(auth(admin.token)).send({ reason: 'spam' });
    expect(ban.status).toBe(200);

    const me = await api().get('/api/me').set(auth(victim.token));
    expect(me.status).toBe(401);
    expect(me.body.banned).toBe(true);

    expect(await publicListingIds()).not.toContain(listing._id);
    expect((await api().get(`/api/listings/${listing._id}`)).status).toBe(404);
    expect((await api().get(`/api/users/${victim.user.id}`)).status).toBe(404);
  });

  it('admin cannot be banned', async () => {
    const admin = await createAdmin();
    const otherAdmin = await createAdmin();
    const res = await api().post(`/api/admin/users/${otherAdmin.user.id}/ban`).set(auth(admin.token)).send({});
    expect(res.status).toBe(400);
    // ինքն իրեն էլ չի կարող
    const self = await api().post(`/api/admin/users/${admin.user.id}/ban`).set(auth(admin.token)).send({});
    expect(self.status).toBe(400);
    expect((await api().get('/api/me').set(auth(otherAdmin.token))).status).toBe(200);
  });
});
