# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Binding**: Every document in `/syncItems/{itemId}` and `/pushAlerts/{alertId}` must have `ownerId == request.auth.uid`.
2. **PII Isolation**: User email addresses and FCM device tokens are stored exclusively under `/users/{userId}/private/settings`, readable and writable only by `request.auth.uid == userId` with verified email.
3. **Immutable Lineage**: `ownerId`, `id`, `uid`, and `createdAt` can never be modified after document creation.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
5. **Terminal State Lock**: Once a `SyncItem` reaches `status == 'archived'`, no further updates are permitted.
6. **Size & Type Bounds**: All string fields enforce explicit `.size()` bounds and IDs enforce `^[a-zA-Z0-9_\-]+$` up to 128 chars. Arrays (`topics`) are capped at `<= 10` elements with first-element type validation when non-empty.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/syncItems/item1` with `auth == null`.
2. **Unverified Email Write**: Creating a `SyncItem` with `email_verified: false`.
3. **Identity Spoofing**: Creating `/syncItems/item2` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
4. **Shadow Ghost Field**: Creating `/users/attacker_uid/public/profile` with extra field `isAdmin: true`.
5. **ID Poisoning**: Creating `/syncItems/${"a".repeat(300)}` exceeding 128-character ID limit.
6. **PII Blanket Read**: Reading `/users/victim_uid/private/settings` while authenticated as `"attacker_uid"`.
7. **Unbounded Array Exhaustion**: Writing `topics: Array(25).fill("news")` to `/users/attacker_uid/private/settings`.
8. **Type Poisoning in Array**: Writing `topics: [12345]` (number instead of string) to `/users/attacker_uid/private/settings`.
9. **Client Timestamp Forgery**: Creating a `SyncItem` with a backdated `createdAt: Timestamp(2020-01-01)`.
10. **Immortal Field Mutation**: Updating `ownerId` or `createdAt` on an existing `SyncItem`.
11. **Terminal State Bypass**: Updating `title` on a `SyncItem` whose existing `status` is `'archived'`.
12. **Blanket List Query Scraping**: Calling `list` on `/syncItems` without a `where('ownerId', '==', uid)` filter.
