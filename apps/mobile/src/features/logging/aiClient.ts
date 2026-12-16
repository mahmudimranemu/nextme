import {
  normalizeAiItems,
  type AiAnalysisResult,
  type AiErrorCode,
  type MealSlot,
} from '@shapeward/domain';
import { supabase } from '../../data/supabaseClient';

// Calls Supabase Edge Functions (analyze-text / analyze-photo / scan-menu).
// No AI keys in the app. Errors map to spec codes; AI_NOT_CONFIGURED and
// AI_UNREADABLE both surface as the J2 failure state (quota untouched).

export class AiClientError extends Error {
  constructor(public code: AiErrorCode) {
    super(code);
  }
}

async function invoke(fn: string, body: Record<string, unknown>): Promise<unknown> {
  if (!supabase) throw new AiClientError('AI_NOT_CONFIGURED');
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    // FunctionsHttpError carries the response; read our error code from it.
    let code: AiErrorCode = 'UNKNOWN';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const parsed = (await ctx.clone().json()) as { error?: string };
        if (parsed.error) code = parsed.error as AiErrorCode;
      }
    } catch {
      code = 'NEEDS_INTERNET';
    }
    if (code === 'UNKNOWN' && /fetch|network/i.test(error.message)) {
      code = 'NEEDS_INTERNET';
    }
    throw new AiClientError(code);
  }
  if (data && typeof data === 'object' && 'error' in data) {
    throw new AiClientError((data as { error: AiErrorCode }).error);
  }
  return data;
}

function toResult(data: unknown): AiAnalysisResult {
  const record = (data ?? {}) as Record<string, unknown>;
  const items = normalizeAiItems(record.items);
  if (!items) throw new AiClientError('AI_UNREADABLE');
  return {
    items,
    editableAssumptions: record.editableAssumptions as
      | AiAnalysisResult['editableAssumptions']
      | undefined,
    quota: record.quota as AiAnalysisResult['quota'],
  };
}

export async function analyzeText(input: {
  text: string;
  slot: MealSlot;
  dietPrefs: string[];
  allergens: string[];
}): Promise<AiAnalysisResult> {
  return toResult(await invoke('analyze-text', { ...input }));
}

export async function analyzePhoto(input: {
  imageBase64: string;
  slot: MealSlot;
  date: string;
  dietPrefs: string[];
  allergens: string[];
}): Promise<AiAnalysisResult> {
  return toResult(await invoke('analyze-photo', { ...input }));
}

export interface MenuDish {
  name: string;
  description?: string;
  kcalLow: number;
  kcalHigh: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  likelyAllergens: string[];
  dietFlags: string[];
  tips: string[];
}

export async function scanMenu(input: {
  imageBase64: string;
  slot: MealSlot;
  date: string;
  remainingKcal: number;
  dietPrefs: string[];
  allergens: string[];
  dislikes: string[];
  dietStyle: string;
}): Promise<{ dishes: MenuDish[]; quota?: { used: number; limit: number | null } }> {
  const data = (await invoke('scan-menu', { ...input })) as Record<string, unknown>;
  const dishes = Array.isArray(data.dishes) ? (data.dishes as MenuDish[]) : [];
  if (dishes.length === 0) throw new AiClientError('AI_UNREADABLE');
  return {
    dishes,
    quota: data.quota as { used: number; limit: number | null } | undefined,
  };
}
