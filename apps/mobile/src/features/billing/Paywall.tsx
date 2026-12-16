import { planLabel } from '@shapeward/domain';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, t } from '../onboarding/stitch';
import { c, card, limeSoft } from '../today/components';
import {
  getPlans,
  purchasePlan,
  restorePurchases,
  type PlanOption,
} from './billing';

// B15 paywall + I3 subscription. Prices from store offerings only; stub
// mode shows plan structure without prices and explains Premium is not
// switched on yet (no fake purchase).

const BENEFITS = [
  'Live future body that updates with your habits',
  'Month 1, Month 3 and Goal timeline',
  'Unlimited photo logging',
  'Unlimited menu scans when you eat out',
  'Personal meal alternatives and full-day plan',
];

export function Paywall(props: {
  visible: boolean;
  onClose: () => void;
  onPurchased?: () => void;
  /** Guests must create an account before Premium can attach to them. */
  guestMode?: boolean;
  onRequireAccount?: () => void;
}) {
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [stub, setStub] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!props.visible) return;
    setMessage(null);
    void getPlans().then(({ plans: loaded, stub: isStub }) => {
      setPlans(loaded);
      setStub(isStub);
      setSelected(loaded[0]?.productId ?? null);
    });
  }, [props.visible]);

  const selectedPlan = plans.find((p) => p.productId === selected) ?? plans[0];

  const buy = async () => {
    if (props.guestMode) {
      props.onRequireAccount?.();
      return;
    }
    if (!selectedPlan) return;
    setBusy(true);
    const result = await purchasePlan(selectedPlan);
    setBusy(false);
    setMessage(result.message);
    if (result.ok) props.onPurchased?.();
  };

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close paywall"
              onPress={props.onClose}
              style={styles.closeCircle}
            >
              <Icon name="close" size={20} color={c.ink} />
            </Pressable>
          </View>
          <View style={[card, { alignItems: 'center', gap: 6, backgroundColor: c.evergreen }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={styles.darkChip}>
                <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Month 1</Text>
              </View>
              <View style={styles.darkChip}>
                <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Month 3</Text>
              </View>
              <View style={[styles.darkChip, { backgroundColor: c.lime }]}>
                <Text style={[t.labelSm, { color: c.ink }]}>Goal</Text>
              </View>
            </View>
            <Icon name="human-handsup" size={64} color={c.lime} />
            <Text style={[t.caption, { color: '#FFFFFF' }]}>
              Your future body, updating with your habits
            </Text>
          </View>
          <Text style={[t.headline, { textAlign: 'center' }]}>Unlock your full journey</Text>
          <View style={{ gap: 8 }}>
            {BENEFITS.map((benefit) => (
              <View key={benefit} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name="check-circle" size={20} color={c.evergreen} />
                <Text style={[t.body, { flex: 1 }]}>{benefit}</Text>
              </View>
            ))}
          </View>
          {plans.length === 0 ? (
            <ActivityIndicator color={c.evergreen} />
          ) : (
            plans.map((plan) => (
              <Pressable
                key={plan.productId}
                accessibilityRole="radio"
                accessibilityLabel={`${plan.title} plan${plan.priceString ? `, ${plan.priceString}` : ''}`}
                accessibilityState={{ selected: selected === plan.productId }}
                onPress={() => setSelected(plan.productId)}
                style={[
                  card,
                  styles.planCard,
                  selected === plan.productId && {
                    borderColor: c.evergreen,
                    borderWidth: 2,
                  },
                ]}
              >
                <Icon
                  name={
                    selected === plan.productId
                      ? 'radiobox-marked'
                      : 'radiobox-blank'
                  }
                  size={24}
                  color={c.evergreen}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={t.title}>
                    {plan.title}
                    {plan.priceString ? ` · ${plan.priceString}` : ''}
                  </Text>
                  <Text style={t.caption}>
                    {plan.periodLabel}
                    {plan.trialLabel ? ` · ${plan.trialLabel}` : ''}
                  </Text>
                </View>
                {plan.badge ? (
                  <View style={styles.badge}>
                    <Text style={[t.labelSm, { color: c.ink }]}>{plan.badge}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))
          )}
          {props.guestMode ? (
            <Text style={[t.caption, { textAlign: 'center' }]}>
              Premium needs a free account first, so your subscription and progress stay
              backed up. Your guest plan moves over with you.
            </Text>
          ) : stub ? (
            <Text style={[t.caption, { textAlign: 'center' }]}>
              Premium preview — prices appear here once the Play Store products are live.
            </Text>
          ) : null}
          {message ? (
            <Text style={[t.body, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              props.guestMode
                ? 'Create account to go Premium'
                : 'Start my 7-day free trial'
            }
            disabled={busy}
            onPress={() => void buy()}
            style={[styles.primaryButton, busy && { opacity: 0.6 }]}
          >
            <Text style={t.labelLg}>
              {props.guestMode
                ? 'Create account to go Premium'
                : selectedPlan?.trialLabel
                  ? 'Start my 7-day free trial'
                  : 'Go Premium'}
            </Text>
          </Pressable>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            Cancel anytime. We'll remind you 2 days before it ends.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue free"
            onPress={props.onClose}
            style={styles.textButton}
          >
            <Text style={[t.labelLg, { color: c.evergreen }]}>Continue free</Text>
          </Pressable>
          <View style={styles.footerLinks}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restore purchase"
              onPress={() =>
                props.guestMode
                  ? setMessage('Create a free account first, then restore your purchase.')
                  : void restorePurchases().then((r) => setMessage(r.message))
              }
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.slate }]}>Restore purchase</Text>
            </Pressable>
            <Text style={t.caption}>·</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Terms"
              onPress={() => void Linking.openURL('https://shapeward.app/terms')}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.slate }]}>Terms</Text>
            </Pressable>
            <Text style={t.caption}>·</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Privacy"
              onPress={() => void Linking.openURL('https://shapeward.app/privacy')}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.slate }]}>Privacy</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function Subscription(props: {
  visible: boolean;
  premium: boolean;
  productId: string | null;
  expiresAt: string | null;
  inTrial: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const renews = props.expiresAt
    ? new Date(props.expiresAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={props.onClose}
              style={styles.closeCircle}
            >
              <Icon name="arrow-left" size={20} color={c.ink} />
            </Pressable>
            <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>Subscription</Text>
          </View>
          {props.premium ? (
            <>
              <View style={[card, { gap: 6, backgroundColor: c.evergreen }]}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="star" size={22} color={c.lime} />
                  <Text style={[t.title, { color: '#FFFFFF' }]}>
                    {planLabel(props.productId)}
                  </Text>
                </View>
                {renews ? (
                  <Text style={[t.body, { color: '#FFFFFF' }]}>
                    {props.inTrial ? `Trial ends ${renews}` : `Renews ${renews}`}
                  </Text>
                ) : null}
                {props.inTrial ? (
                  <Text style={[t.caption, { color: '#FFFFFF' }]}>
                    We'll remind you 2 days before it ends.
                  </Text>
                ) : null}
              </View>
              <Text style={t.title}>What you have</Text>
              {[
                'Live future body',
                'Two futures',
                'Unlimited photo logs',
                'Unlimited menu scans',
                'Meal alternatives and full-day plan',
                'All share designs',
              ].map((item) => (
                <View key={item} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="check" size={20} color={c.evergreen} />
                  <Text style={t.body}>{item}</Text>
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change plan"
                onPress={props.onUpgrade}
                style={styles.secondaryButton}
              >
                <Text style={[t.labelLg, { color: c.evergreen }]}>Change plan</Text>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Manage in Google Play"
                onPress={() =>
                  void Linking.openURL(
                    'https://play.google.com/store/account/subscriptions',
                  )
                }
                style={styles.secondaryButton}
              >
                <Text style={[t.labelLg, { color: c.evergreen }]}>Manage in Google Play</Text>
              </Pressable>
            </>
          ) : (
            <View style={[card, { gap: 8, alignItems: 'center' }]}>
              <Icon name="star-outline" size={40} color={c.evergreen} />
              <Text style={t.title}>You're on the free plan</Text>
              <Text style={[t.bodySlate, { textAlign: 'center' }]}>
                Today, water, weigh-ins, streaks and text logging are free forever.
                Premium adds the live future body and unlimited AI logging.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="See Premium"
                onPress={props.onUpgrade}
                style={styles.primaryButton}
              >
                <Text style={t.labelLg}>See Premium</Text>
              </Pressable>
            </View>
          )}
          {message ? (
            <Text style={[t.body, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Restore purchase"
            onPress={() => void restorePurchases().then((r) => setMessage(r.message))}
            style={styles.textButton}
          >
            <Text style={[t.labelSm, { color: c.evergreen }]}>Restore purchase</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  closeCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    backgroundColor: limeSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.evergreen,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
