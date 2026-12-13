/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification).
 * Designed to run against the Firebase Local Emulator Suite (@firebase/rules-unit-testing).
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  { id: 1, name: 'Unauthenticated read rejected', collection: '/syncItems/item1', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write rejected', collection: '/syncItems/item1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity spoofing ownerId rejected', collection: '/syncItems/item2', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field isAdmin rejected', collection: '/users/u1/public/profile', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Oversized 300-char doc ID rejected', collection: '/syncItems/oversized', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Cross-user PII private settings read rejected', collection: '/users/victim/private/settings', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Unbounded topics array (>10) rejected', collection: '/users/u1/private/settings', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Non-string element in topics array rejected', collection: '/users/u1/private/settings', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp rejected', collection: '/syncItems/item3', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Mutation of immutable ownerId rejected', collection: '/syncItems/item1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Update on archived terminal SyncItem rejected', collection: '/syncItems/archived1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unfiltered collection list query rejected', collection: '/syncItems', operation: 'list', expected: 'PERMISSION_DENIED' },
];
