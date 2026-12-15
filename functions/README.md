# Backend functions

Backend decision (Imran, 15 Dec 2026): **Supabase Free** — Postgres + Auth +
Storage + Edge Functions. The actual functions live in
[`../supabase/functions/`](../supabase/functions/) (analyze-text,
analyze-photo, scan-menu, revenuecat-webhook, weekly-pace, export-data,
delete-account) as typed stubs for now.

This folder is kept from the original spec layout (§4.2) as a pointer.
Firebase is **not** wired in. FCM (push) and Crashlytics may be added later
as optional free Firebase services — decision deferred, nothing depends on
them yet.
