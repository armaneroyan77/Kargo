import { describe, it, expect } from 'vitest';
import { api, models, createUser, auth } from './helpers.js';

describe('Profile', () => {
  it('PUT /api/me with isAdmin: true does NOT make the user admin', async () => {
    const { token, user } = await createUser();
    const res = await api()
      .put('/api/me')
      .set(auth(token))
      .send({ name: 'Նոր անուն', phone: '+374 91 123456', region: 'yerevan', isAdmin: true, isBanned: false });
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Նոր անուն');
    expect(res.body.user.isAdmin).toBe(false);

    const dbUser = await models().User.findById(user.id).lean();
    expect(dbUser.isAdmin).toBe(false);
    // ադմինի էջը դեռ փակ է
    const admin = await api().get('/api/admin/reports').set(auth(res.body.token));
    expect(admin.status).toBe(403);
  });
});
