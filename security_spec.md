# Security Specification — Ghala Plant Workshop Certificates

## 1. Data Invariants

1. **Global Default Deny**: Any unmatched Firestore path is denied for both read and write.
2. **Verified-User Read Catalog**: `/equipment/{equipmentId}` and `/workshopMeta/current` store only equipment tags, descriptions, workshop locations, expiry dates, QR images, and document URLs (zero user PII). Read (`get`, `list`) strictly requires `isVerifiedUser()` (`request.auth != null && request.auth.token.email_verified == true`) and explicitly evaluates `existing().isPublic == true`.
3. **Verified Admin Writes Only**: Creating, updating, or deleting `/equipment/{equipmentId}` or `/workshopMeta/{metaId}` requires an authenticated user with `request.auth.token.email_verified == true` who passes `isAdmin()`.
4. **Path Variable Hardening**: Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId(...)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) to block oversized or malformed document IDs.
5. **Strict Schema & Size Enforcement**: Every incoming write validates exact key membership (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), string `size()` caps, regex validation on dates and URLs, and server timestamp integrity (`request.time`).
6. **Immutable Ownership & Creation Metadata**: `createdAt` and `createdBy` cannot be altered after document creation; `updatedBy` must always equal `request.auth.uid`.
7. **Admin Privilege Isolation**: Non-admin authenticated users cannot read or write `/admins/{userId}` or elevate their own role.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Equipment Write**: Anonymous client tries `setDoc(/equipment/eq-1, validPayload)`.
2. **Unverified Email Admin Spoof**: User signs in with `email: "sardarjohnmech@gmail.com"` and `email_verified: false`, attempting `create` on `/equipment/eq-1`.
3. **Non-Admin Authenticated Write**: Verified user (`other@example.com`) attempts `create` or `delete` on `/equipment/eq-1`.
4. **Shadow Ghost Field Injection**: Admin sends valid `Equipment` create payload plus `isVerified: true` or `adminOverride: true`.
5. **Oversized ID Poisoning**: Admin attempts `setDoc` with a 200-character document ID or invalid characters (`eq/../../bad`).
6. **Identity Spoofing on `createdBy`/`updatedBy`**: Admin creates `/equipment/eq-1` with `createdBy: "someone-else"`.
7. **Client-Spoofed Timestamp**: Admin sends a forged past `Date` for `createdAt` or `updatedAt` instead of `serverTimestamp()`.
8. **Malformed Expiry Date**: Admin writes `tpi: "not-a-date"` or a 50-char string instead of `YYYY-MM-DD` or `""`.
9. **XSS/Invalid URL in `link`**: Admin writes `link: "javascript:alert(1)"` instead of `""` or `https://...`.
10. **Immutable Field Mutation on Update**: Admin attempts to overwrite `createdAt` or `createdBy` during an `update`.
11. **Self-Privilege Escalation on `/admins/{uid}`**: Signed-in non-admin user attempts `setDoc(/admins/${uid}, { role: "admin" })`.
12. **Unmatched Collection Access**: Any user attempts read/write on `/users/u1` or `/secrets/key`.
