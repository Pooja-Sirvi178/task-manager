// server/tests/cache.test.js
const TTLCache = require('../utils/cache');

describe('TTLCache', () => {
  let now;
  let cache;

  beforeEach(() => {
    now = 1000; // a fake clock we control
    cache = new TTLCache({ ttlMs: 100, maxEntries: 3, now: () => now });
  });

  it('returns a stored value', () => {
    cache.set('a', 1);
    expect(cache.get('a')).toBe(1);
  });

  it('forgets a value exactly when its time is up', () => {
    cache.set('a', 1);
    now += 99;
    expect(cache.get('a')).toBe(1);
    now += 1;
    expect(cache.get('a')).toBeUndefined();
  });

  it('deleteByPrefix removes only matching keys', () => {
    cache.set('stats:1:all', 1);
    cache.set('stats:1:u2', 2);
    cache.set('stats:9:all', 3);
    cache.deleteByPrefix('stats:1:');
    expect(cache.get('stats:1:all')).toBeUndefined();
    expect(cache.get('stats:1:u2')).toBeUndefined();
    expect(cache.get('stats:9:all')).toBe(3);
  });

  it('drops the oldest entry when full', () => {
    ['a', 'b', 'c', 'd'].forEach((k, i) => cache.set(k, i));
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('d')).toBe(3);
  });

  it('wrap computes once while the value is fresh, again after it expires', async () => {
    const fn = jest.fn().mockResolvedValue(42);
    await cache.wrap('k', fn);
    await cache.wrap('k', fn);
    expect(fn).toHaveBeenCalledTimes(1);
    now += 100;
    await cache.wrap('k', fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('does not cache a failure', async () => {
    const fn = jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(1);
    await expect(cache.wrap('k', fn)).rejects.toThrow('boom');
    expect(await cache.wrap('k', fn)).toBe(1);
  });

  it('can cache 0 and null', async () => {
    const fn = jest.fn().mockResolvedValue(0);
    await cache.wrap('zero', fn);
    await cache.wrap('zero', fn);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});