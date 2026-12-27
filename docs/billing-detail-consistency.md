# Billing detail consistency

Primary and additional charges use the same master-defined work, object_amount and object_quantity_price formats. Inputs, server validation, pricing and invoice detail rendering follow those modes. Stored detail modes and legacy draft formats are retained when master settings change. Existing invoice records are not migrated.

Regression coverage includes custom master services, multi-line receipts and purchases, integer and decimal unit rules, reopening drafts, cancelling edits, promoting a remaining group after deleting the primary group, and resulting totals. Sales, Manage Service and Reimburst retain their specialized formats.
