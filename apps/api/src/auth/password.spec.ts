import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('verifies the right password only', async () => {
    const stored = await hashPassword('s3cret-pass');
    expect(stored).toMatch(/^scrypt\$/);
    await expect(verifyPassword('s3cret-pass', stored)).resolves.toBe(true);
    await expect(verifyPassword('wrong', stored)).resolves.toBe(false);
  });
  it('rejects malformed hashes', async () => {
    await expect(verifyPassword('x', 'plain')).resolves.toBe(false);
  });
});
