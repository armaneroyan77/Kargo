// Այս ֆայլում login-ի սահմանաչափը իրական լռելյայն արժեքն է (10 փորձ 15 րոպեում)։
// env-ը փոխվում է app-ը բեռնելուց առաջ (helpers-ը app-ը բեռնում է առաջին կանչի ժամանակ),
// իսկ ամեն թեստային ֆայլ աշխատում է առանձին պրոցեսում
import { describe, it, expect } from 'vitest';
import { createUser, loginAs } from './helpers.js';

delete process.env.RATE_LIMIT_LOGIN;

describe('Rate limit', () => {
  it('login is limited: the 11th attempt → 429, even with the correct password', async () => {
    const { email } = await createUser();
    for (let i = 1; i <= 10; i++) {
      const res = await loginAs(email, 'wrong-password');
      expect(res.status, `attempt ${i}`).toBe(401);
    }
    const blocked = await loginAs(email).set('Accept-Language', 'en');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ error: 'Too many attempts. Please try again later' });
    expect(blocked.headers['ratelimit-policy']).toBe('10;w=900');
  });
});
