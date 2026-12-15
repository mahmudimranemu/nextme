// D2 text logging (spec §8.4) — STUB (M0 scaffold). No real AI keys/calls yet.
// TODO: Validate auth, rate-limit 60/hour/user, call vision/text model with structured output, ground with USDA FoodData Central, return items[] with kcal ranges.
// Backend: Supabase Edge Function (Deno). Service-role key stays server-side.
Deno.serve(async (_req: Request) => {
  return new Response(
    JSON.stringify({ error: 'NOT_IMPLEMENTED', fn: 'analyze-text' }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
