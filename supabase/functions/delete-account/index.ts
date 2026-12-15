// I4 delete account (spec §13): deletes the auth user; every user table
// cascades via ON DELETE CASCADE. Irreversible — app confirms twice.
import { corsHeaders, json, requireUser, serviceClient } from '../_shared/ai.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const userId = await requireUser(req);
  if (!userId) return json({ error: 'UNAUTHORIZED' }, 401);
  const { error } = await serviceClient().auth.admin.deleteUser(userId);
  if (error) return json({ error: 'DELETE_FAILED' }, 500);
  return json({ ok: true });
});
