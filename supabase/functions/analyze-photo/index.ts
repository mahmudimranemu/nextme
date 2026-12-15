// D3-D4 photo logging (spec §8.5) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Check quota (free 3/day) BEFORE analysis, analyse uploaded image, delete upload immediately, increment quota only on success.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'analyze-photo' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
