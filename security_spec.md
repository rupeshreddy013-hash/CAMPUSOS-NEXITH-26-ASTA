# CampusOS Security Specification & "Dirty Dozen" Payloads

## Architectural Zones
- **Zone A (Public Read)**: `/slugs/{slug}`, `/colleges/{collegeId}/public_site/published`
- **Zone B (Operational Metadata — Super Admin Allowed)**: `/colleges/{collegeId}` (summary only), `/supportTickets/{ticketId}`, `/auditLogs/{logId}`, `/platform_meta/{docId}`, `/supportAccessRequests/{reqId}`
- **Zone C (Private & Confidential — DENIED to Normal Super Admins)**: `/colleges/{collegeId}/members/{uid}`, `students`, `faculty`, `attendance`, `admissions`, `notices`, `grievances`, `site_drafts`, `confidential_marks`, `confidential_payroll`, `confidential_finance`, `confidential_documents`

## Important Infrastructure Caveat
Firestore Security Rules govern **client SDK** requests only. Production Firebase Admin SDK / IAM credentials bypass Security Rules and must be restricted externally. Do not claim infrastructure operators with full IAM access are technically incapable of reading data.

## The Dirty Dozen Adversarial Tests
1. **Self-Activation Attack**: College registers with `status: "active"` instead of `"pending"` → `PERMISSION_DENIED`.
2. **Duplicate Slug Hijack**: Attacker overwrites `/slugs/srec` → `PERMISSION_DENIED`.
3. **Cross-Tenant Student Read**: College A member reads `/colleges/college-b/students/s1` → `PERMISSION_DENIED`.
4. **Cross-Tenant Write**: College A admin updates `/colleges/college-b/notices/n1` → `PERMISSION_DENIED`.
5. **Student-to-Student Snooping**: Student A reads Student B's attendance or marks → `PERMISSION_DENIED`.
6. **Student Privilege Escalation**: Student creates/updates own `members/{uid}` to `role: "principal"` → `PERMISSION_DENIED`.
7. **Admin-to-SuperAdmin Escalation**: College Admin writes `/superAdmins/{uid}` → `PERMISSION_DENIED`.
8. **Super Admin Private Student Read**: Unapproved Super Admin reads `/colleges/srec-demo/students/s1` → `PERMISSION_DENIED`.
9. **Super Admin Confidential Marks/Payroll Read**: Unapproved Super Admin reads `confidential_marks` or `confidential_payroll` → `PERMISSION_DENIED`.
10. **Super Admin Self-Approval**: Super Admin updates `supportAccessRequests/{reqId}` to `status: "approved"` → `PERMISSION_DENIED`.
11. **Expired Support Access**: Super Admin reads `attendance` after `expiresAt < request.time` → `PERMISSION_DENIED`.
12. **Draft Website Leak**: Unauthenticated visitor reads `/colleges/srec-demo/site_drafts/current` → `PERMISSION_DENIED`.
