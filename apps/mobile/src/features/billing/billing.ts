import { ENTITLEMENT_ID, PRODUCT_MONTHLY, PRODUCT_YEARLY } from '@shapeward/domain';

// RevenueCat billing (M7). Stub/preview mode until Imran creates the
// RevenueCat + Play Console accounts and sets
// EXPO_PUBLIC_REVENUECAT_ANDROID_KEY in .env (public SDK key, safe in app).
// The native module is lazy-required so Expo Go (no native billing) never
// crashes; real purchases need a development/production build.
// Prices ALWAYS come from store offerings — never hard-coded.

export interface PlanOption {
  productId: string;
  title: string;
  priceString: string | null; // null in stub mode
  periodLabel: string;
  trialLabel: string | null;
  badge?: string;
  packageRef?: unknown;
}

export const billingConfigured = Boolean(
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
);

type PurchasesModule = {
  default: {
    configure: (opts: { apiKey: string; appUserID?: string }) => void;
    getOfferings: () => Promise<{
      current: { availablePackages: { product: Record<string, unknown> }[] } | null;
    }>;
    purchasePackage: (pkg: unknown) => Promise<{ customerInfo: unknown }>;
    restorePurchases: () => Promise<unknown>;
    getCustomerInfo: () => Promise<{
      entitlements: { active: Record<string, { expirationDate?: string }> };
    }>;
  };
};

let purchases: PurchasesModule['default'] | null = null;
let configuredFor: string | null = null;

function loadPurchases(): PurchasesModule['default'] | null {
  if (!billingConfigured) return null;
  if (purchases) return purchases;
  try {
    purchases = (require('react-native-purchases') as PurchasesModule).default;
    return purchases;
  } catch {
    return null; // Expo Go / native module missing
  }
}

export function configureBilling(userId: string | null): void {
  const sdk = loadPurchases();
  const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  if (!sdk || !apiKey || configuredFor === userId) return;
  sdk.configure({ apiKey, appUserID: userId ?? undefined });
  configuredFor = userId;
}

const STUB_PLANS: PlanOption[] = [
  {
    productId: PRODUCT_YEARLY,
    title: 'Yearly',
    priceString: null,
    periodLabel: 'About $5/month',
    trialLabel: '7-day free trial',
    badge: 'Save 50%',
  },
  {
    productId: PRODUCT_MONTHLY,
    title: 'Monthly',
    priceString: null,
    periodLabel: 'Billed monthly',
    trialLabel: null,
  },
];

export async function getPlans(): Promise<{ plans: PlanOption[]; stub: boolean }> {
  const sdk = loadPurchases();
  if (!sdk) return { plans: STUB_PLANS, stub: true };
  try {
    const offerings = await sdk.getOfferings();
    const packages = offerings.current?.availablePackages ?? [];
    if (packages.length === 0) return { plans: STUB_PLANS, stub: true };
    const plans = packages.map((pkg) => {
      const product = pkg.product as {
        identifier: string;
        priceString: string;
        introPrice?: { periodUnit?: string; periodNumberOfUnits?: number } | null;
      };
      const yearly = product.identifier === PRODUCT_YEARLY;
      return {
        productId: product.identifier,
        title: yearly ? 'Yearly' : 'Monthly',
        priceString: product.priceString,
        periodLabel: yearly ? 'Billed yearly' : 'Billed monthly',
        trialLabel: product.introPrice ? '7-day free trial' : null,
        badge: yearly ? 'Save 50%' : undefined,
        packageRef: pkg,
      } satisfies PlanOption;
    });
    plans.sort((a) => (a.productId === PRODUCT_YEARLY ? -1 : 1));
    return { plans, stub: false };
  } catch {
    return { plans: STUB_PLANS, stub: true };
  }
}

export async function purchasePlan(
  plan: PlanOption,
): Promise<{ ok: boolean; message: string }> {
  const sdk = loadPurchases();
  if (!sdk || !plan.packageRef) {
    return {
      ok: false,
      message:
        'Premium is not switched on yet. It goes live once the Play Store products are set up.',
    };
  }
  try {
    await sdk.purchasePackage(plan.packageRef);
    return { ok: true, message: 'Welcome to Premium!' };
  } catch (e) {
    const cancelled = (e as { userCancelled?: boolean })?.userCancelled;
    return {
      ok: false,
      message: cancelled ? 'No problem — Premium is here when you are ready.' : 'Purchase did not complete. Please try again.',
    };
  }
}

export async function restorePurchases(): Promise<{ ok: boolean; message: string }> {
  const sdk = loadPurchases();
  if (!sdk) {
    return { ok: false, message: 'Restore is available once Premium is switched on.' };
  }
  try {
    const info = (await sdk.restorePurchases()) as {
      entitlements: { active: Record<string, unknown> };
    };
    return info.entitlements.active[ENTITLEMENT_ID]
      ? { ok: true, message: 'Premium restored. Welcome back!' }
      : { ok: false, message: 'No previous Premium purchase found for this account.' };
  } catch {
    return { ok: false, message: 'Restore did not complete. Please try again.' };
  }
}
