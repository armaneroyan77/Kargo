import { describe, it, expect } from 'vitest';
import { api, models, createUser, createListing, auth } from './helpers.js';

describe('Reports', () => {
  it('cannot report own listing', async () => {
    const owner = await createUser();
    const listing = await createListing(owner.token);
    const res = await api()
      .post('/api/reports')
      .set(auth(owner.token))
      .send({ targetType: 'listing', targetId: listing._id, reason: 'spam' });
    expect(res.status).toBe(400);
    expect(await models().Report.countDocuments()).toBe(0);
  });

  it('second report of the same target → 409', async () => {
    const owner = await createUser();
    const reporter = await createUser();
    const listing = await createListing(owner.token);
    const send = () =>
      api().post('/api/reports').set(auth(reporter.token)).send({ targetType: 'listing', targetId: listing._id, reason: 'spam' });

    expect((await send()).status).toBe(201);
    const second = await send();
    expect(second.status).toBe(409);
    expect(second.body.error).toBeTruthy();
    expect(await models().Report.countDocuments()).toBe(1);
  });
});
