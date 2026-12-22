# Supabase storage candidate

This branch prepares the existing Apps Script persistence layer to use Supabase REST while keeping current authorization, password verification, and Drive uploads.

## Current state

The private invoice_stage snapshot is validated against 287 source records. It is not the live store. The SQL in supabase/portal-records.sql is a candidate and has not been applied.

## Deployment prerequisites

Run candidate tests and existing application tests. Apply the candidate schema to a test project and copy a fresh snapshot into portal_records, mapping source keys to record_key and Akun, Master, Tarif, Bukti, Invoice to collection. Keep JSON payloads unchanged. Compare every record and validate totals, ownership, and invoice numbers.

Use a separate Apps Script test deployment with Script Properties PORTAL_STORAGE=supabase, SUPABASE_URL and SUPABASE_SERVER_KEY. Store the server key in Script Properties only. The existing Worker AUTH_SECRET must stay identical for existing password verification. Never publish account payloads or credentials in this repository.

No change to the default production backend occurs until PORTAL_STORAGE is explicitly set. Supabase errors are returned without writing to Sheets.

## Remaining checks before cutover

Test all three roles, login, password changes, draft edits, evidence append, pricing, approval, rejection, payment, PDF, deletion visibility, and invoice numbering against a separate test deployment. Test pagination and access denial with anon and authenticated keys. Verify REST exposure and server grants in the chosen project.

The current global Apps Script locks still serialize operations. This initial adapter does not claim a measured speedup and does not move business logic to Cloudflare.

For cutover, pause writes, copy final changes, reconcile, then switch configuration. After any Supabase writes, switching back requires reconciling those writes into Sheets first to avoid losing new data.

## Source validation

22 accounts, 36 master entries, 28 tariffs, 105 evidence records, 96 invoices. Exact JSON comparison with source found zero missing, extra or changed records at validation time. No orphan invoice owners, duplicate invoice numbers, invoice key mismatches or mismatches between populated totals and item sums were found. Four submitted invoices have null totals and require the existing pricing workflow.
