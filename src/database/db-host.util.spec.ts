import { isLocalDbHost } from './db-host.util';

describe('isLocalDbHost', () => {
  it('accepts localhost variants', () => {
    expect(isLocalDbHost('localhost')).toBe(true);
    expect(isLocalDbHost('127.0.0.1')).toBe(true);
    expect(isLocalDbHost('::1')).toBe(true);
    expect(isLocalDbHost(undefined)).toBe(true);
  });

  it('rejects Supabase pooler and other remote hosts', () => {
    expect(isLocalDbHost('aws-1-ap-south-1.pooler.supabase.com')).toBe(false);
    expect(isLocalDbHost('db.example.com')).toBe(false);
  });
});
