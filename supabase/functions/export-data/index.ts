// Data export (spec §14.1) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Collect all user rows, return JSON download. Auth required.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'export-data' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
