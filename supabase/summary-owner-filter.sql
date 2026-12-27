create or replace view public.portal_invoice_summaries with (security_invoker=true) as
 SELECT record_key,
    jsonb_build_object('id', payload -> 'id'::text, 'owner', payload -> 'owner'::text, 'number', payload -> 'number'::text, 'status', payload -> 'status'::text, 'total', payload -> 'total'::text, 'updatedAt', payload -> 'updatedAt'::text, 'approvedAt', payload -> 'approvedAt'::text, 'dueAt', payload -> 'dueAt'::text, 'applicantDeletedAt', payload -> 'applicantDeletedAt'::text, 'applicantDeletePendingAt', payload -> 'applicantDeletePendingAt'::text, 'adminHiddenAt', payload -> 'adminHiddenAt'::text, 'profile', jsonb_build_object('name', payload #> '{profile,name}'::text[]), 'data', jsonb_build_object('requestDate', payload #> '{data,requestDate}'::text[], 'requestType', payload #> '{data,requestType}'::text[], 'requestCategory', payload #> '{data,requestCategory}'::text[], 'projectType', payload #> '{data,projectType}'::text[]), 'payment',
        CASE
            WHEN (payload -> 'payment'::text) IS NULL THEN NULL::jsonb
            ELSE jsonb_build_object('date', payload #> '{payment,date}'::text[], 'amount', payload #> '{payment,amount}'::text[])
        END, 'applicantNotice', payload -> 'applicantNotice'::text, 'items', COALESCE(( SELECT jsonb_agg(jsonb_build_object('description', j.value -> 'description'::text, 'unit', j.value -> 'unit'::text, 'amount', j.value -> 'amount'::text)) AS jsonb_agg
           FROM jsonb_array_elements(portal_records.payload -> 'items'::text) j(value)), '[]'::jsonb), 'history', COALESCE(( SELECT jsonb_agg(jsonb_build_object('action', j.value -> 'action'::text, 'at', j.value -> 'at'::text)) AS jsonb_agg
           FROM jsonb_array_elements(portal_records.payload -> 'history'::text) j(value)), '[]'::jsonb)) AS payload,
    portal_records.payload ->> 'owner'::text AS owner_id
   FROM portal_records
  WHERE collection = 'Invoice'::text;
revoke all on public.portal_invoice_summaries from public,anon,authenticated;
grant select on public.portal_invoice_summaries to service_role;
