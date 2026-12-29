# Security Specification — Vice Net VI

## Collections & Relationship Map
- `/escapeRooms/{roomSetId}`: Root collection of teacher-owned Escape Room configurations.
  - Contains **no PII** (no emails, names, phone numbers, or addresses).
  - Ownership source of truth: `resource.data.ownerId` (Firebase Auth UID).
  - Students open a shared link (`?session=<roomSetId>`) using a 12-char cryptographically random ID and perform a single `get` read without authentication.
  - Listing (`/escapeRooms` query) is strictly restricted to verified authenticated owners (`resource.data.ownerId == request.auth.uid`) or verified admins.
- `/admins/{adminId}`: Read-only self-lookup document (`allow get` only when `request.auth.uid == adminId`; all writes denied).

## Data Invariants
1. Every document ID in `get`, `create`, `update`, and `delete` matches `^[a-zA-Z0-9_-]{4,64}$`.
2. `ownerId` on `create` must equal `request.auth.uid` and is immutable on `update`.
3. `createdAt` must equal `request.time` on `create` and is immutable on `update`.
4. `updatedAt` must equal `request.time` on both `create` and `update`.
5. No extra/shadow keys allowed (`hasAll` + `hasOnly` on `create`; `affectedKeys().hasOnly(...)` on `update`).
6. `penaltySeconds` is an integer between `5` and `180`.
7. `rooms` is a list of length `1..6`; `rooms[0]` is a strictly bounded map containing `challenges` list of length `1..8`, and `rooms[0].challenges[0]` is a validated challenge map.
8. Every string has an explicit `.size()` bound matching `SCHEMA_LIMITS` in `src/types/escape.ts` and `firebase-blueprint.json`.

## The Dirty Dozen (Rejected Payloads -> PERMISSION_DENIED)
1. **Unauthenticated create**: `POST /escapeRooms/vn6-abc123456789` with `auth == null`.
2. **Unverified email create**: `email_verified: false` spoofing the admin email `gladian@hotmail.it`.
3. **Identity spoofing**: Creating a document with `ownerId: "victim-uid"` when logged in as `attacker-uid`.
4. **Shadow field injection**: Including an unexpected key `isVerified: true` or `role: "admin"` on create or update.
5. **Owner hijack on update**: Attempting to include `ownerId` in an update request.
6. **Immutable timestamp tampering**: Modifying `createdAt` or passing a client-forged `updatedAt != request.time`.
7. **Cross-tenant update/delete**: Verified teacher B updating or deleting teacher A's session.
8. **Blanket list scraping**: Anonymous user or teacher B querying `collection(db, 'escapeRooms')` without matching `ownerId`.
9. **ID poisoning**: Requesting `/escapeRooms/../../etc` or a 200-char document ID.
10. **Oversized string / Denial of Wallet**: `title` with 500 characters (> 100 max).
11. **Unbounded array injection**: `rooms` containing 0 items or 7+ items, or `rooms[0].challenges` exceeding 8 items.
12. **Self-assigned admin**: Client write attempting `setDoc(doc(db, 'admins', myUid), { active: true })`.
