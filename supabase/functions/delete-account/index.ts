// Account deletion (spec §14.1) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Delete storage files, all user rows, auth user, RevenueCat customer. Auth required.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'delete-account' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
