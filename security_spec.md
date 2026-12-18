# ProInspect Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity Integrity (`ownerUid`)**: Every user profile (`/users/{userId}`), isolated PII record (`/users/{userId}/private/info`), saved property (`/users/{userId}/properties/{propertyId}`), and cloud booking record (`/bookings/{bookingId}`) MUST carry `ownerUid == request.auth.uid` on creation and preserve `ownerUid` immutably across updates.
2. **Privilege Isolation (`role` & `/admins`)**: Self-registration on `/users/{userId}` is locked strictly to `role == 'CUSTOMER'`. Users cannot change their own `role` field on update, nor can anyone other than the bootstrapped verified admin (`info@remotebusinesspartner.com.au` with `email_verified == true`) write to `/admins/{adminId}`.
3. **Email Verification Gate**: Standard write operations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`. Unverified tokens and spoofing attempts without `email_verified == true` are denied.
4. **Master Gate Parent Integrity**: Subcollection writes to `/users/{userId}/private/info` and `/users/{userId}/properties/{propertyId}` require the parent `/users/{userId}` document to exist.
5. **PII Isolation & Zero Blanket Reads**: No collection allows blanket `isSignedIn()` reads or client-delegated `list` queries. `/users/{userId}/private/info` denies `list` completely and permits `get` strictly for `isOwner(userId) || isAdmin()`. `/bookings` `list` rules explicitly validate `resource.data.ownerUid == request.auth.uid || isAdmin()`.
6. **Temporal Integrity & Immortality**: `createdAt`, `grantedAt`, and `updatedAt` timestamps MUST equal `request.time` on creation/modification, and `createdAt` / `grantedAt` / `ownerUid` are immutable after creation.
7. **Terminal State Locking**: Once a `/bookings/{bookingId}` document reaches `COMPLETED` or `CANCELLED`, non-admin users cannot update it.
8. **Shadow Field & Resource Exhaustion Prevention**: Every `create` enforces exact `hasAll` + `hasOnly` key allowlists; every `update` uses action-based `affectedKeys().hasOnly(...)` + `isValid[Entity]()` validation; every path ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and every string/integer has strict bounds.

---

## 2. The "Dirty Dozen" Adversarial Payloads

### Payload 1: Self-Assigned Admin Role on User Profile Creation (Identity / Privilege Escalation)
```json
{
  "targetPath": "/users/user_attacker_1",
  "operation": "create",
  "auth": { "uid": "user_attacker_1", "email": "attacker@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_attacker_1",
    "displayName": "Attacker",
    "role": "ADMIN",
    "createdAt": "SERVER_TIMESTAMP",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`incoming().role == 'CUSTOMER'`).

### Payload 2: Shadow / Ghost Field Injection on Profile Create
```json
{
  "targetPath": "/users/user_alice",
  "operation": "create",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_alice",
    "displayName": "Alice",
    "role": "CUSTOMER",
    "isVerified": true,
    "createdAt": "SERVER_TIMESTAMP",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`hasOnly` rejects `isVerified`).

### Payload 3: Unverified Bootstrapped Admin Email Spoof Attack
```json
{
  "targetPath": "/admins/user_spoof",
  "operation": "create",
  "auth": { "uid": "user_spoof", "email": "info@remotebusinesspartner.com.au", "email_verified": false },
  "data": {
    "uid": "user_spoof",
    "email": "info@remotebusinesspartner.com.au",
    "grantedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`isBootstrappedAdmin()` mandates `email_verified == true`).

### Payload 4: Cross-Tenant `ownerUid` Spoofing on Booking Create
```json
{
  "targetPath": "/bookings/bkg_spoof_1",
  "operation": "create",
  "auth": { "uid": "user_attacker_1", "email": "attacker@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_victim_1",
    "bookingReference": "PI-WA-99999999",
    "serviceCode": "PRO-RES-01-001",
    "serviceName": "Routine Inspection",
    "sector": "RESIDENTIAL",
    "propertyAddress": "10 St Georges Terrace",
    "suburb": "Perth",
    "postcode": "6000",
    "pathway": "GUEST",
    "bookingStatus": "CONFIRMED",
    "paymentStatus": "PAID",
    "schedulingStatus": "SCHEDULED",
    "scheduledStartUtc": "2026-12-20T01:00:00Z",
    "scheduledEndUtc": "2026-12-20T02:00:00Z",
    "totalCents": 19500,
    "currency": "AUD",
    "createdAt": "SERVER_TIMESTAMP",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`incoming().ownerUid == request.auth.uid`).

### Payload 5: Orphaned Subcollection Write Without Parent `/users/{userId}` Doc (Master Gate)
```json
{
  "targetPath": "/users/user_no_parent/properties/prop_1",
  "operation": "create",
  "auth": { "uid": "user_no_parent", "email": "orphan@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_no_parent",
    "addressLine1": "12 Hay Street",
    "suburb": "Subiaco",
    "state": "WA",
    "postcode": "6008",
    "sector": "RESIDENTIAL",
    "bedrooms": 3,
    "bathrooms": 2,
    "parking": 1,
    "propertyNotes": "",
    "createdAt": "SERVER_TIMESTAMP",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`exists(/databases/.../users/$(userId))`).

### Payload 6: PII Cross-User Read Attempt on `/users/{victimId}/private/info`
```json
{
  "targetPath": "/users/user_victim_1/private/info",
  "operation": "get",
  "auth": { "uid": "user_attacker_1", "email": "attacker@example.com", "email_verified": true },
  "data": null
}
```
*Expected Result*: `PERMISSION_DENIED` (`isOwner(userId) || isAdmin()`).

### Payload 7: Unfiltered Query Scraping Attempt (`list` on `/bookings` without owner scope)
```json
{
  "targetPath": "/bookings",
  "operation": "list",
  "auth": { "uid": "user_attacker_1", "email": "attacker@example.com", "email_verified": true },
  "query": { "limit": 50 }
}
```
*Expected Result*: `PERMISSION_DENIED` (`allow list` requires `resource.data.ownerUid == request.auth.uid || isAdmin()`).

### Payload 8: Update-Gap Role Elevation on `/users/{userId}`
```json
{
  "targetPath": "/users/user_alice",
  "operation": "update",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "data": {
    "role": "ADMIN",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`affectedKeys().hasOnly(['displayName', 'updatedAt'])` and `incoming().role == existing().role`).

### Payload 9: Client-Forged Timestamp Backdating on Create
```json
{
  "targetPath": "/users/user_alice",
  "operation": "create",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_alice",
    "displayName": "Alice",
    "role": "CUSTOMER",
    "createdAt": "2020-01-01T00:00:00Z",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`incoming().createdAt == request.time`).

### Payload 10: Terminal State Modification on Completed Booking
```json
{
  "targetPath": "/bookings/bkg_completed_1",
  "operation": "update",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "existingState": { "bookingStatus": "COMPLETED" },
  "data": {
    "bookingStatus": "SCHEDULED",
    "schedulingStatus": "SCHEDULED",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`!(existing().bookingStatus in ['COMPLETED', 'CANCELLED'])`).

### Payload 11: Path ID Poisoning (Invalid Characters / Oversized Doc ID)
```json
{
  "targetPath": "/bookings/bad$id..injection",
  "operation": "create",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_alice",
    "bookingReference": "PI-WA-10000001"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`isValidId(bookingId)` enforces `^[a-zA-Z0-9_-]+$` and length `<= 128`).

### Payload 12: Value Poisoning / Non-WA Postcode & Oversized Notes on SavedProperty
```json
{
  "targetPath": "/users/user_alice/properties/prop_bad",
  "operation": "create",
  "auth": { "uid": "user_alice", "email": "alice@example.com", "email_verified": true },
  "data": {
    "ownerUid": "user_alice",
    "addressLine1": "12 George St",
    "suburb": "Sydney",
    "state": "NSW",
    "postcode": "2000",
    "sector": "RESIDENTIAL",
    "bedrooms": 2,
    "bathrooms": 1,
    "parking": 1,
    "propertyNotes": "x".repeat(600),
    "createdAt": "SERVER_TIMESTAMP",
    "updatedAt": "SERVER_TIMESTAMP"
  }
}
```
*Expected Result*: `PERMISSION_DENIED` (`state == 'WA'`, `postcode` matches `^6[0-9]{3}$`, `propertyNotes.size() <= 500`).
