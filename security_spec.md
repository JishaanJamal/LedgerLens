# Meridian CRM Security Specification (Phase 0)

## Data Invariants
1. Every business record (`/accounts`, `/contacts`, `/leads`, `/opportunities`, `/cases`, `/workflows`, `/workflowLogs`, `/forecasts`, `/settings`) belongs strictly to a single authenticated, email-verified `ownerId == request.auth.uid`.
2. Users can only read/list/write their own `/users/{userId}` document (`userId == request.auth.uid`) to isolate PII (`email`, `phone`).
3. `ownerId` and `createdAt` are immutable on update; `createdAt` on create and `updatedAt` on update must equal `request.time`.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
5. Every string field is bounded by strict `.size()` caps matching `firebase-blueprint.json`.
6. No client can introduce shadow fields; `create` enforces `keys().hasAll(...) && keys().hasOnly(...)`, and `update` enforces `isValid[Entity](incoming())` + `affectedKeys().hasOnly(...)`.
7. Resolved service cases and terminal forecast/workflow logs cannot be mutated by non-admin clients (`workflowLogs` and `forecasts` are append-only/deletable by owner).

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/accounts` -> PERMISSION_DENIED
2. Cross-tenant `list` of `/opportunities` without `ownerId == uid` filter -> PERMISSION_DENIED
3. Spoofed `ownerId` on `/leads` create -> PERMISSION_DENIED
4. Shadow field injection `{ isAdmin: true }` on `/users/{uid}` create -> PERMISSION_DENIED
5. Client-forged `createdAt` timestamp on `/accounts` create -> PERMISSION_DENIED
6. Changing `ownerId` on `/opportunities/{id}` update -> PERMISSION_DENIED
7. 5000-character junk string in `/cases/{id}` `subject` -> PERMISSION_DENIED
8. Malicious ID `/accounts/bad..id!` containing invalid characters -> PERMISSION_DENIED
9. Invalid enum value `stage: "Magic Close"` on `/opportunities` -> PERMISSION_DENIED
10. Modifying an immutable `/workflowLogs/{id}` document -> PERMISSION_DENIED
11. Modifying a `Resolved` `/cases/{id}` status backwards -> PERMISSION_DENIED
12. Unverified email user writing to `/workflows/{id}` -> PERMISSION_DENIED
