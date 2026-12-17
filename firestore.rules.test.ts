/**
 * Security rules specification tests covering the "Dirty Dozen" attack payloads
 * against firestore.rules. Run with Firebase Emulator Suite when installed locally.
 */
export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unauthenticated Equipment Write',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: null,
    payload: { no: '24000436' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'u1', email: 'sardarjohnmech@gmail.com', email_verified: false },
    payload: { no: '24000436' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-Admin Verified User Write',
    collectionPath: '/equipment/eq_1',
    operation: 'delete',
    auth: { uid: 'u2', email: 'guest@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { sl: '1', no: '24000436', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Oversized / Invalid Document ID',
    collectionPath: `/equipment/${'a'.repeat(180)}`,
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { sl: '1', no: '24000436' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Identity Spoofing on createdBy',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { createdBy: 'other-uid', updatedBy: 'admin1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Malformed Expiry Date',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { tpi: 'INVALID-DATE' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unsafe javascript: URL in link',
    collectionPath: '/equipment/eq_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { link: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdBy Mutation on Update',
    collectionPath: '/equipment/eq_1',
    operation: 'update',
    auth: { uid: 'admin1', email: 'sardarjohnmech@gmail.com', email_verified: true },
    payload: { createdBy: 'forged-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Self-Privilege Escalation on /admins',
    collectionPath: '/admins/u2',
    operation: 'create',
    auth: { uid: 'u2', email: 'guest@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unmatched Collection Access',
    collectionPath: '/secrets/config',
    operation: 'get',
    auth: { uid: 'u2', email: 'guest@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
