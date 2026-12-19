# Security Specification — Damoh Advocate Directory

## 1. Data Invariants
1. **No Direct Public Edits**: Regular users (signed in or anonymous) can **never** create, modify, or delete documents in `/approved_numbers/{advocateId}`.
2. **Verified Admin Gate**: Only a signed-in user with `email_verified == true` and email `gsoni015@gmail.com` (or listed in `/admins/{uid}`) may approve/reject requests and publish numbers to `/approved_numbers/{advocateId}`.
3. **Pending-Only Submissions**: Non-admin submissions into `/phone_requests/{requestId}` must start with `status == 'pending'`, include the submitter's authentic `request.auth.uid` and verified `request.auth.token.email`, valid 10-digit Indian mobile number (`^[6-9][0-9]{9}$`), and server timestamps (`request.time`).
4. **PII Isolation**: `/phone_requests` contains submitter email addresses. Reads (`get` and `list`) are strictly restricted to the owning submitter (`submittedByUid == request.auth.uid`) or the Admin (`isAdmin()`). `/approved_numbers` stores zero submitter PII.
5. **Terminal State Locking**: Once a request transitions out of `'pending'` to `'approved'` or `'rejected'`, it cannot be modified again (except Admin override via explicit correction).
6. **Atomic Approval**: Approving a request requires atomically writing the matching `/approved_numbers/{advocateId}` document in the same batch (`getAfter(...)`).
7. **Immutable Identity & Timestamps**: `advocateId`, `submittedByUid`, `submittedByEmail`, and `createdAt` cannot be modified on update.
8. **Strict Key & Size Limits**: Every document create enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every string enforces `.size()` limits; every ID path variable enforces `isValidId(...)`.

## 2. Adversarial "Dirty Dozen" Payloads (All MUST Return PERMISSION_DENIED)
1. Unauthenticated write to `/approved_numbers/12`.
2. Signed-in non-admin write to `/approved_numbers/12`.
3. Non-admin email spoofing (`email == 'gsoni015@gmail.com'` with `email_verified == false`).
4. Non-admin creating `/phone_requests/req1` with `status: 'approved'` (bypassing admin).
5. Non-admin creating `/phone_requests/req1` with `submittedByUid` set to someone else's UID.
6. Non-admin creating `/phone_requests/req1` with a shadow field (`isVerified: true`).
7. Non-admin creating `/phone_requests/req1` with invalid phone `"12345"` or `"abc"`.
8. Non-admin creating `/phone_requests/req1` with forged `createdAt` client timestamp.
9. Non-admin reading (`get` or `list`) another user's `/phone_requests` document.
10. Non-admin updating their own request's `status` to `'approved'`.
11. Resource poisoning with oversized 1,500-char document ID or 5,000-char `relationNote`.
12. Non-admin writing to `/admins/{theirUid}` to self-assign admin privileges.
