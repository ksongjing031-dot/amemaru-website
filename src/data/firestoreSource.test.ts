import { describe, expect, it } from 'vitest';
import { isPermissionDenied } from './firestoreSource';

describe('Security Rules に断られたかの判定', () => {
  it('code だけで判定する（Firestore Lite のエラーは instanceof が成り立たないことがあるため）', () => {
    expect(isPermissionDenied({ name: 'FirebaseError', code: 'permission-denied', message: 'x' })).toBe(true);
    expect(isPermissionDenied({ code: 'unavailable' })).toBe(false);
    expect(isPermissionDenied(new Error('permission-denied'))).toBe(false);
    expect(isPermissionDenied(null)).toBe(false);
    expect(isPermissionDenied(undefined)).toBe(false);
  });
});
