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
