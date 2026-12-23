# TraceLab Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every user profile (`/users/{userId}`) contains PII (`email`). Only the authenticated, email-verified user whose `request.auth.uid == userId` may read or write their profile.
2. **Master Gate for Lesson Progress**: Per-user lesson completion documents (`/users/{userId}/lessonProgress/{lessonId}`) require the parent `/users/{userId}` document to exist and belong to `request.auth.uid`.
3. **Scoped List Queries**: Every `allow list` on `assessments`, `vulnerabilities`, and `reports` enforces `resource.data.ownerId == request.auth.uid` at the rule level.
4. **Immutable Ownership & Timestamps**: `ownerId` (or `uid`) and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must match `request.time`.
5. **Strict Schema Keys & Size Bounds**: Every document enforces `hasAll` and `hasOnly` on creation, `affectedKeys().hasOnly(...)` on update, `isValidId()` on document IDs, and `.size()` limits on every string and array.
6. **Value-Typed Updates**: Every `allow update` begins with `isValid[Entity](incoming())` to prevent type or size poisoning on allowed keys.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Identity Spoofing on Profile Create**: `{ "uid": "other-user", "displayName": "Attacker", ... }` -> Denied (`uid != request.auth.uid`).
2. **Shadow Field Injection on Profile**: `{ "uid": "<self>", ..., "isAdmin": true }` -> Denied (`hasOnly` rejects `isAdmin`).
3. **Cross-User Profile Read (PII Leak)**: `GET /users/victim-uid` as `attacker-uid` -> Denied (`userId != request.auth.uid`).
4. **Client Timestamp Forgery on Assessment**: `{ ..., "createdAt": "2020-01-01T00:00:00Z" }` -> Denied (`createdAt != request.time`).
5. **Owner Reassignment on Vulnerability Update**: `PATCH /vulnerabilities/v1 { "ownerId": "victim-uid" }` -> Denied (`affectedKeys` excludes `ownerId` and immutability check fails).
6. **Invalid Severity Enum Poisoning**: `PATCH /vulnerabilities/v1 { "severity": "Extreme" }` -> Denied (`isValidVulnerability` rejects unknown enum).
7. **CVSS Out-of-Range Injection**: `POST /vulnerabilities { ..., "cvssScore": 15 }` -> Denied (`cvssScore <= 10.0`).
8. **Oversized Array Denial-of-Wallet**: `POST /assessments { ..., "findings": [21 items] }` -> Denied (`findings.size() <= 20`).
9. **ID Poisoning Attack**: `PUT /vulnerabilities/bad$id!...` or 1.5KB ID -> Denied (`isValidId` regex and `size() <= 128`).
10. **Blanket List Query Scraping**: `LIST /reports` without `where('ownerId', '==', uid)` -> Denied (`resource.data.ownerId == request.auth.uid`).
11. **Unverified Email Write**: Write with `email_verified: false` -> Denied (`isVerified()` required).
12. **Orphaned Lesson Progress Write**: `PUT /users/new-uid/lessonProgress/l1` when parent `/users/new-uid` does not exist -> Denied (`exists(/users/userId)` Master Gate).
