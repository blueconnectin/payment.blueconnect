# API performance measurement

The Worker adds Server-Timing to API responses. It contains only durations and a backend call count. It does not record credentials, identifiers, request bodies, SQL or response data.

total measures Worker elapsed time through response creation. backend is the sum of signed portal bridge calls to Apps Script, including request signing and response parsing. backend_max is the longest bridge call. backend_calls is the count. Concurrent calls can make the sum exceed total. These metrics do not isolate Supabase query time and do not include browser rendering or network time to the browser. Legacy upload and configuration calls are not included in the portal bridge count.

Use browser Network response headers for login, /api/me, /api/portal dashboard, list and get. Compare the same role, data and action, keeping first-load and repeat-load results separate. Do not infer a percentage improvement without before and after samples. Account disabling, session validation, rate limits and authorization are unchanged.

This stage adds measurement only. Direct Cloudflare database access requires a later implementation and separate authorization tests.
