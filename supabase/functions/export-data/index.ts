// I4 export my data (spec §13): all user rows as JSON, RLS-scoped reads
// via service role filtered by the verified user id.
import { corsHeaders, json, requireUser, serviceClient } from '../_shared/ai.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const userId = await requireUser(req);
  if (!userId) return json({ error: 'UNAUTHORIZED' }, 401);
  const db = serviceClient();
  const [profile, days, foodLogs, weighIns, favourites, entitlement] =
    await Promise.all([
      db.from('profiles').select('*').eq('id', userId).maybeSingle(),
      db.from('days').select('*').eq('user_id', userId),
      db.from('food_logs').select('*').eq('user_id', userId),
      db.from('weigh_ins').select('*').eq('user_id', userId),
      db.from('favourites').select('*').eq('user_id', userId),
      db.from('entitlements').select('*').eq('user_id', userId).maybeSingle(),
    ]);
  return json({
    exportedAt: new Date().toISOString(),
    app: 'Shapeward',
    profile: profile.data?.profile ?? null,
    plan: profile.data?.plan ?? null,
    days: days.data ?? [],
    foodLogs: foodLogs.data ?? [],
    weighIns: weighIns.data ?? [],
    favourites: favourites.data ?? [],
    entitlement: entitlement.data ?? null,
  });
});
