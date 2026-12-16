import { Disclaimer } from '@shapeward/ui';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../data/supabaseClient';
import { useSession } from '../auth/useSession';
import { configureBilling } from '../billing/billing';
import { Paywall, Subscription } from '../billing/Paywall';
import { useOnboardingStore } from '../onboarding/store';
import { Icon, t } from '../onboarding/stitch';
import { RemindersSettings } from '../today/RemindersSettings';
import { c, card, limeSoft } from '../today/components';
import { useTodayStore } from '../today/store';
import { useToday } from '../today/useToday';
import { PrivacyData } from './PrivacyData';

// I1 profile tab (+ I2 reminders, I3 subscription, I4 privacy modals).

export default function ProfileScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { clearCompleted, resetDraft, beginGuestSignup } = useOnboardingStore();
  const view = useToday();
  const clearToday = useTodayStore((s) => s.clearAll);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [entitlement, setEntitlement] = useState<{
    productId: string | null;
    expiresAt: string | null;
    inTrial: boolean;
  }>({ productId: null, expiresAt: null, inTrial: false });

  useEffect(() => {
    configureBilling(session?.user.id ?? null);
    if (!session || !supabase) return;
    void supabase
      .from('entitlements')
      .select('product_id, expires_at, in_trial')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setEntitlement({
            productId: data.product_id,
            expiresAt: data.expires_at,
            inTrial: data.in_trial,
          });
        }
      });
  }, [session]);

  const signOut = async () => {
    await supabase?.auth.signOut();
    clearCompleted();
    clearToday();
    router.replace('/');
  };

  const profile = view.profile;
  const guestMode = view.guestMode;
  const name =
    profile?.displayName ?? session?.user.email ?? (guestMode ? 'Guest' : 'Your profile');
  const memberSince = session?.user.created_at
    ? new Date(session.user.created_at).toLocaleDateString('en-GB', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  const row = (label: string, caption: string | null, icon: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[card, styles.row]}
    >
      <View style={styles.rowIcon}>
        <Icon name={icon as 'target'} size={20} color={c.evergreen} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={t.body}>{label}</Text>
        {caption ? <Text style={t.caption}>{caption}</Text> : null}
      </View>
      <Icon name="chevron-right" size={20} color={c.slate} />
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={styles.avatarCircle}>
            <Text style={[t.headline, { color: '#FFFFFF' }]}>
              {name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={t.headline}>{name}</Text>
            {memberSince ? <Text style={t.caption}>Member since {memberSince}</Text> : null}
          </View>
          {view.premium ? (
            <View style={styles.premiumPill}>
              <Icon name="star" size={14} color={c.ink} />
              <Text style={t.labelSm}>Premium</Text>
            </View>
          ) : null}
        </View>

        {guestMode ? (
          <View style={[card, { gap: 10, backgroundColor: c.evergreenTint }]}>
            <Text style={t.title}>Guest mode — your data is only on this phone</Text>
            <Text style={t.body}>
              Your plan and logs are not backed up. Create a free account and we will move
              everything over — nothing is lost.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create account to back up your plan"
              onPress={() => {
                beginGuestSignup();
                router.replace('/(onboarding)');
              }}
              style={styles.guestCta}
            >
              <Text style={[t.labelLg, { color: '#FFFFFF' }]}>
                Create account to back up your plan
              </Text>
            </Pressable>
          </View>
        ) : null}

        {profile
          ? row(
              'My plan',
              `Goal ${profile.plan.targetWeightKg} kg · ${profile.plan.dailyKcal.toLocaleString()} kcal · ${profile.dietStyle.charAt(0).toUpperCase()}${profile.dietStyle.slice(1)}`,
              'target',
              () => router.push('/(tabs)/progress'),
            )
          : null}
        {profile
          ? row(
              'Food preferences',
              [
                ...profile.dietPrefs.map(
                  (d) => d.charAt(0).toUpperCase() + d.slice(1).replace('_', ' '),
                ),
                ...profile.allergens.map((a) => `no ${a}`),
                profile.dislikes.length ? 'dislikes set' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'No preferences set',
              'silverware-fork-knife',
              () => router.push('/(tabs)/recipes'),
            )
          : null}
        {row('Meal times and reminders', null, 'bell-outline', () => setRemindersOpen(true))}
        {row('Units', profile ? `${profile.weightUnit}, cm, ml` : 'kg, cm, ml', 'ruler', () =>
          router.push('/(tabs)/today'),
        )}
        {row('Appearance', 'Light / Dark / System', 'theme-light-dark', () =>
          router.push('/(tabs)/today'),
        )}
        {row('Subscription', view.premium ? 'Premium' : 'Free plan', 'star-outline', () =>
          setSubscriptionOpen(true),
        )}
        {!view.premium
          ? row('See Premium', 'Live future body, unlimited AI logging', 'auto-fix', () =>
              setPaywallOpen(true),
            )
          : null}
        {row('Privacy and data', null, 'lock-outline', () => setPrivacyOpen(true))}
        {row('Help and feedback', null, 'help-circle-outline', () =>
          void Linking.openURL('mailto:hello@shapeward.app?subject=Shapeward%20feedback'),
        )}

        <Text style={[t.caption, { textAlign: 'center' }]}>Shapeward · Version 1.0.0</Text>
        <Text style={[t.caption, { textAlign: 'center' }]}>
          Shapeward gives general wellness guidance, not medical advice.
        </Text>
        <Disclaimer />
        {session ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={() => void signOut()}
            style={styles.logoutButton}
          >
            <Text style={[t.labelLg, { color: c.evergreen }]}>Log out</Text>
          </Pressable>
        ) : null}
        {__DEV__ ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dev restart onboarding"
            onPress={() => {
              resetDraft();
              router.replace('/(onboarding)');
            }}
            style={styles.logoutButton}
          >
            <Text style={[t.labelSm, { color: c.slate }]}>Dev: restart onboarding</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <RemindersSettings
        visible={remindersOpen}
        view={view}
        onClose={() => setRemindersOpen(false)}
      />
      <Subscription
        visible={subscriptionOpen}
        premium={view.premium}
        productId={entitlement.productId}
        expiresAt={entitlement.expiresAt}
        inTrial={entitlement.inTrial}
        onClose={() => setSubscriptionOpen(false)}
        onUpgrade={() => {
          setSubscriptionOpen(false);
          setPaywallOpen(true);
        }}
      />
      <Paywall
        guestMode={guestMode}
        onRequireAccount={() => {
          setPaywallOpen(false);
          beginGuestSignup();
          router.replace('/(onboarding)');
        }}
        visible={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onPurchased={() => {
          setPaywallOpen(false);
          view.actions.refresh();
        }}
      />
      <PrivacyData
        guestMode={guestMode}
        visible={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        onAccountDeleted={() => {
          setPrivacyOpen(false);
          clearCompleted();
          clearToday();
          router.replace('/');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: c.evergreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumPill: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: limeSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCta: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.evergreen,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  logoutButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.evergreen,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
