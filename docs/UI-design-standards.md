# BCI application UI standards

The Invoice portal applies these principles to its existing teal theme. When applying them in another BCI app, keep that app's brand colors; reuse the interaction and layout principles rather than copying Invoice's palette.

| Principle | Implementation |
| --- | --- |
| Visual hierarchy | One primary action per task; prioritize totals, status and the next step. Group secondary actions and history in labeled disclosures. Keep critical information available. |
| Spacing system | Use a 4 px base scale: 4, 8, 12, 16, 20, 24, 32 px. Avoid arbitrary gaps, oversized cards and decorative empty space. |
| Type scale | Captions 12 px, labels 14 px, body 16 px, section titles 20 px, page titles 24 px, prominent figures up to 32 px. Adjust responsively, never truncate monetary amounts. |
| Semantic color | Brand teal for actions and ready-to-pay; blue for review; green for paid; orange for revision; amber for confirmation; red for rejection/overdue; gray for draft. Keep status labels visible so meaning does not depend on color. |
| Thumb zone | Place primary mobile actions near the bottom of their task and navigation at the bottom. Aim for 44 px or larger touch targets and sufficient spacing. Never obscure controls or content with fixed chrome. |
| Micro-interaction | Use short 140 ms transitions and visible pressed, focus, busy, success, and error states. Respect reduced-motion settings. Avoid animation that delays work or hides status. |

Invoice uses `--bci-space-*`, `--bci-type-*`, `--bci-status-*`, `--bci-hit` and `--bci-motion` CSS tokens in both the portal and request form.

Before release:
- Test Admin, Finance and Pemohon at phone, tablet and desktop widths.
- Check that filters, disclosures, tabs, actions and keyboard focus work; no overflow outside intentional table scroll regions.
- Verify the review contains one billing table and accurate server-calculated amounts.
- Keep access controls, invoice data, evidence, calculations and workflow unchanged during a UI-only update.

## Additional UX acceptance

7. Progressive disclosure: show essential amounts, status and next action; expand optional filters, history and controls.
8. Consistency: keep navigation, labels, forms and status semantics consistent.
9. Accessibility: labeled controls, keyboard focus, readable contrast, no page overflow.
10. Error prevention: separate fresh invoice creation from explicit draft continuation; do not silently open a previously remembered draft. Keep draft data intact.
11. Efficient workflow: allow return to Invoice saya when configuration fails; keep the current draft route after autosave.
12. Loading/empty/error states: session loading is visible, failed configuration remains gated, and retry is distinct from returning to the list.

## Premium design refinement

A deep teal tonal header, clearly marked workflow stages and a lighter work surface form the approved BCI premium direction. Form progress and status stay visible, with a single strong next-step action and minimal outline clutter. Keep the request data, draft recovery, service-loading gate, required evidence, and the single review table intact. Dashboard metrics are actual values only. Use local/system fonts and no added remote assets. Test actual role-specific screens and preview before release.

## Penyempurnaan tata letak setelah premium

- Judul ruang kerja selalu tampil sebelum ringkasan. Empat KPI daftar memakai satu grup ringkas; daftar dan filter dapat dipindai tanpa melewati kartu besar.
- Desktop/tablet lebar menggunakan layout sejajar; 641–1024px menggunakan bottom navigation, dua kolom daftar, dan grafik yang tidak terpotong. Pada mobile, informasi inti kartu disusun dalam dua kolom.
- Nama/ID panjang membungkus, nominal rata kanan, status dan aksi tidak saling bertabrakan. Aksi tetap bisa diakses, tombol sentuh minimum 44px.
- Master, tarif, akun, arsip memakai kartu responsif dengan label dan nilai yang jelas pada HP/tablet, tabel tetap pada desktop. Form tiga langkah tetap satu tabel rincian tagihan.
- Uji synthetic roles Admin, Finance, Pemohon pada 360/390/768/1024/1440; tidak mengubah perhitungan, API, hak akses, maupun validasi transaksi.
