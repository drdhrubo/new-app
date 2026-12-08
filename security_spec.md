# Gademeet Security Specification (Phase 0)

## 1. Data Invariants
1. **Age & Rules Gate**: A user profile in `/users/{userId}` can only be created when `ageVerified == true`, `acceptedRules == true`, and `status == 'active'`.
2. **PII Isolation**: User email addresses and birth years are strictly isolated in `/users/{userId}/private/info`, readable only by the owner (`request.auth.uid == userId`) or a verified admin.
3. **Self-Service Ban Prevention**: A user cannot create their profile with `status: 'banned'`, nor can they update their own `status`, `dailyMinutesLimit`, or `uid`.
4. **Report Integrity**: A safety report in `/reports/{reportId}` must set `reporterUid == request.auth.uid`, `status == 'pending'`, and `moderatorNote == ''` on creation. Only verified admins can transition a report to `'actioned'` or `'dismissed'`, and terminal states cannot be altered by non-admins.
5. **Blocklist Ownership**: Users can only read, create, and delete entries in their own `/users/{userId}/blocks/{blockedUid}` subcollection.
6. **Ban Authority**: Only verified admins can write or revoke records in `/bans/{bannedUid}`.
7. **Waitlist Privacy**: Anyone may submit a schema-validated waitlist entry, while reads and lists are restricted exclusively to admins.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Admin Spoof**: Sign-in with `email: 'drdhrubo3429@gmail.com'` and `email_verified: false` reading `/reports` -> DENIED.
2. **Self-Role Escalation**: User writes `/admins/{uid}` with `{ uid, role: 'admin' }` -> DENIED.
3. **Underage Profile Bypass**: User creates `/users/{uid}` with `ageVerified: false` -> DENIED.
4. **Ghost Field Injection (Shadow Update)**: User updates `/users/{uid}` adding `{ isVerified: true }` -> DENIED.
5. **Self-Quota Manipulation**: User updates `/users/{uid}` modifying `dailyMinutesLimit: 99999` -> DENIED.
6. **Self-Unban Attack**: Banned user updates `/users/{uid}` setting `status: 'active'` -> DENIED.
7. **PII Cross-User Scrape**: User A calls `get` on `/users/userB/private/info` -> DENIED.
8. **Blanket User List Scrape**: Non-admin user calls `list` on `/users` -> DENIED.
9. **Report Forgery**: User A creates `/reports/rep1` with `reporterUid: 'userB'` -> DENIED.
10. **Report State Shortcut**: User A creates `/reports/rep2` with `status: 'actioned'` -> DENIED.
11. **Oversized ID Poisoning**: User creates `/reports/<200-char invalid ID>` -> DENIED.
12. **Client Timestamp Tampering**: User creates `/reports/rep3` with backdated `createdAt` (`!= request.time`) -> DENIED.
