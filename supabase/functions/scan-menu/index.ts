// E1-E3 menu scan (spec §8.6) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Check quota (free 1/week), extract dishes, rank with @nextme/domain menuRanking (allergen rule), return topPicks/moderate/notGreatFit.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'scan-menu' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
