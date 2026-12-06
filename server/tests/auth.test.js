import { describe, it, expect } from 'vitest';
import { api, models, createUser, loginAs, createAdmin, auth, PASSWORD } from './helpers.js';

describe('Auth', () => {
  it('register OK', async () => {
    const res = await api().post('/api/register').send({
      name: 'Արման',
      email: 'New@Example.com',
      password: PASSWORD,
      phone: '091123456',
      region: 'yerevan',
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ name: 'Արման', email: 'new@example.com', phone: '+374 91 123456', isAdmin: false });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('duplicate email → 409', async () => {
    const { email } = await createUser();
    const res = await api()
      .post('/api/register')
      .send({ name: 'Other', email: email.toUpperCase(), password: PASSWORD, phone: '+374 91 123456', region: 'yerevan' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBeTruthy();
  });

  it('short password → 400', async () => {
    const res = await api()
      .post('/api/register')
      .send({ name: 'Short', email: 'short@example.com', password: '123', phone: '+374 91 123456', region: 'yerevan' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(await models().User.countDocuments()).toBe(0);
  });

  it('login OK', async () => {
    const { email, user } = await createUser();
    const res = await loginAs(email);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
    // token-ը աշխատում է
    const me = await api().get('/api/me').set(auth(res.body.token));
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);
  });

  it('wrong password → 401', async () => {
    const { email } = await createUser();
    const res = await loginAs(email, 'wrong-password');
    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });

  it('banned user cannot log in', async () => {
    const admin = await createAdmin();
    const victim = await createUser();
    const ban = await api().post(`/api/admin/users/${victim.user.id}/ban`).set(auth(admin.token)).send({ reason: 'spam' });
    expect(ban.status).toBe(200);
    const res = await loginAs(victim.email);
    expect(res.status).toBe(403);
    expect(res.body.banned).toBe(true);
    expect(res.body.token).toBeUndefined();
  });
});
