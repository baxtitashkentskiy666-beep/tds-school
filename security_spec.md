# TDS School Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. Public school reference collections (`classes`, `schedules`, `meals`, `bellSlots`, `teachers`, `announcements`, `events`, `schoolInfo`) are readable by visitors, but writable **only** by verified Administrators (`isAdmin()`).
2. Student records (`students`) store zero sensitive PII (no phone numbers, addresses, emails, or passwords) and are readable **only** by Administrators, Teachers, or Students whose `studentAccessApproved == true` and only for their own `classId`.
3. User profiles (`users/{userId}`) cannot self-assign `role == 'admin'` or `studentAccessApproved == true` on creation, cannot escalate `role` or `studentAccessApproved` on update, and cannot directly reassign `classId` after initial selection without Administrator approval.
4. Class change requests (`classChangeRequests`) can be created only by the owning verified user with `status == 'pending'` and `createdAt == request.time`, and approved/rejected only by Administrators.
5. Admin registry (`admins/{userId}`) is writable only by the bootstrapped system owner (`baxtitashkentskiy666@gmail.com` with verified email) or existing verified Administrators.
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` (max 128 chars), every string enforces explicit `.size()` bounds, and every create/update enforces exact `keys().hasAll(...)` / `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated create on `/classes/7-A` -> Denied (`!isVerified()`).
2. Student creating `/users/{uid}` with `role: "admin"` -> Denied (`role` must be `student` or `teacher`).
3. Student creating `/users/{uid}` with `studentAccessApproved: true` -> Denied (`studentAccessApproved` must be `false`).
4. Student updating `/users/{uid}` to set `role: "admin"` or `studentAccessApproved: true` -> Denied (`affectedKeys` + field equality).
5. Student updating `/users/{uid}` to change `classId` when `existing().classId != ""` -> Denied (requires admin approval).
6. Unapproved student listing `/students` -> Denied (`studentAccessApproved == false`).
7. Approved student of `7-A` listing `/students` with `classId == "8-A"` -> Denied (`resource.data.classId == user.classId`).
8. Unverified email user writing `/classChangeRequests/req1` -> Denied (`email_verified != true`).
9. Student creating `/classChangeRequests/req1` with `status: "approved"` -> Denied (`status` must be `pending`).
10. User injecting shadow field `isRoot: true` on `/users/{uid}` create -> Denied (`hasOnly(...)`).
11. User injecting 2KB path ID on `/announcements/{1500_char_id}` -> Denied (`isValidId`).
12. Teacher attempting to delete `/schedules/s1` or update `/schoolInfo/main` -> Denied (`!isAdmin()`).
