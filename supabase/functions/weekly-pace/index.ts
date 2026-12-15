// Weekly pace job (spec §9.4) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Scheduled: recompute projection per user with domain code, write projection_current, send push (FCM later).
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'weekly-pace' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
