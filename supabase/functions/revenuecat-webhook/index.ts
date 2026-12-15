// RevenueCat webhook (spec §10.2) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Verify webhook auth header, upsert entitlements row via service role.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'revenuecat-webhook' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
