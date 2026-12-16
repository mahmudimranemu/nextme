import { normalizeConsents, type Consents } from '@shapeward/domain';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../data/supabaseClient';
import { useOnboardingStore } from '../onboarding/store';
import { useTodayStore } from '../today/store';
import { Icon, t } from '../onboarding/stitch';
import { c, card } from '../today/components';

// I4 privacy and data: export JSON, consent toggles, delete account
// (double confirm), policy/terms links. Photos analysed then deleted.

export function PrivacyData(props: {
  visible: boolean;
  onClose: () => void;
  onAccountDeleted: () => void;
  /** Guest: everything is local — consents/export/delete stay on-device. */
  guestMode?: boolean;
}) {
  const [consents, setConsents] = useState<Consents>(normalizeConsents(null));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!props.visible) return;
    if (props.guestMode) {
      const profile = useTodayStore.getState().profile;
      if (profile) setConsents(normalizeConsents(profile.consents));
      return;
    }
    if (!supabase) return;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user || !supabase) return;
      const { data: row } = await supabase
        .from('profiles')
        .select('consents')
        .eq('id', data.user.id)
        .maybeSingle();
      if (row) setConsents(normalizeConsents(row.consents));
    });
  }, [props.visible, props.guestMode]);

  const saveConsents = async (next: Consents) => {
    setConsents(next);
    if (props.guestMode) {
      const today = useTodayStore.getState();
      if (today.profile) {
        today.setProfile({
          ...today.profile,
          consents: next as unknown as Record<string, unknown>,
        });
      }
      return;
    }
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from('profiles').update({ consents: next }).eq('id', data.user.id);
  };

  const exportData = async () => {
    if (props.guestMode) {
      // Local export: the guest's on-device data, no server involved.
      setBusy('export');
      setMessage(null);
      try {
        const today = useTodayStore.getState();
        const payload = {
          exportedAt: new Date().toISOString(),
          guestMode: true,
          profile: today.profile,
          days: today.days,
          weighIns: today.weighIns,
          favourites: today.favourites,
        };
        const uri = `${FileSystem.cacheDirectory}shapeward-my-data.json`;
        await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload, null, 2));
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/json' });
        } else {
          setMessage('Your data export is ready but sharing is unavailable on this device.');
        }
      } catch {
        setMessage('Export could not be prepared on this device. Please try again.');
      } finally {
        setBusy(null);
      }
      return;
    }
    if (!supabase) return;
    setBusy('export');
    setMessage(null);
    try {
      const { data, error } = await supabase.functions.invoke('export-data', { body: {} });
      if (error || !data) throw new Error('export failed');
      const uri = `${FileSystem.cacheDirectory}shapeward-my-data.json`;
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/json' });
      } else {
        setMessage('Your data export is ready but sharing is unavailable on this device.');
      }
    } catch {
      setMessage('Export needs internet and the export service switched on. Please try again later.');
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = () => {
    if (props.guestMode) {
      Alert.alert(
        'Delete all data on this phone?',
        "This can't be undone. Your guest plan, logs, weigh-ins and streak will be permanently deleted from this phone.",
        [
          { text: 'Keep my data', style: 'cancel' },
          {
            text: 'Delete everything',
            style: 'destructive',
            onPress: () => {
              useTodayStore.getState().clearAll();
              useOnboardingStore.getState().clearCompleted();
              useOnboardingStore.getState().resetDraft();
              props.onAccountDeleted();
            },
          },
        ],
      );
      return;
    }
    Alert.alert(
      'Delete my account and all data?',
      "This can't be undone. Your plan, logs, weigh-ins and streak will be permanently deleted.",
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Are you absolutely sure?', 'There is no way back after this.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Yes, delete',
                style: 'destructive',
                onPress: () => void runDelete(),
              },
            ]);
          },
        },
      ],
    );
  };

  const runDelete = async () => {
    if (!supabase) return;
    setBusy('delete');
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) throw new Error('delete failed');
      await supabase.auth.signOut();
      props.onAccountDeleted();
    } catch {
      setMessage('Deletion needs internet and the delete service switched on. Please try again later.');
    } finally {
      setBusy(null);
    }
  };

  const toggle = (
    label: string,
    caption: string,
    value: boolean,
    onChange: (v: boolean) => void,
  ) => (
    <View style={[card, styles.toggleRow]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={t.body}>{label}</Text>
        <Text style={t.caption}>{caption}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.evergreen }}
      />
    </View>
  );

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={props.onClose}
              style={styles.backCircle}
            >
              <Icon name="arrow-left" size={20} color={c.ink} />
            </Pressable>
            <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>Privacy and data</Text>
          </View>
          <View style={[card, { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.evergreenTint }]}>
            <Icon name="lock" size={22} color={c.evergreen} />
            <Text style={[t.body, { flex: 1 }]}>
              Your data is private by default. Nothing is shared unless you tap share.
            </Text>
          </View>
          {message ? (
            <Text style={t.body} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Download my data"
            disabled={busy != null}
            onPress={() => void exportData()}
            style={[card, styles.actionRow]}
          >
            <Icon name="download" size={22} color={c.evergreen} />
            <Text style={[t.body, { flex: 1 }]}>Download my data</Text>
            {busy === 'export' ? <ActivityIndicator color={c.evergreen} /> : null}
          </Pressable>
          {toggle(
            'Keep food photos',
            'Off: photos are analysed and then deleted',
            consents.keepFoodPhotos,
            (v) => void saveConsents({ ...consents, keepFoodPhotos: v }),
          )}
          {toggle(
            'Personalised suggestions',
            'Meal ideas based on your plan and preferences',
            consents.personalisedSuggestions,
            (v) => void saveConsents({ ...consents, personalisedSuggestions: v }),
          )}
          {toggle(
            'Analytics to improve the app',
            'Anonymous usage only — never weight, food or photos',
            consents.analytics,
            (v) => void saveConsents({ ...consents, analytics: v }),
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              props.guestMode ? 'Delete all data on this phone' : 'Delete my account and all data'
            }
            disabled={busy != null}
            onPress={deleteAccount}
            style={[card, styles.actionRow, { borderColor: 'rgba(242,169,59,0.6)' }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.body, { color: '#8A5A00' }]}>
                {props.guestMode
                  ? 'Delete all data on this phone'
                  : 'Delete my account and all data'}
              </Text>
              <Text style={t.caption}>This can't be undone.</Text>
            </View>
            {busy === 'delete' ? <ActivityIndicator color={c.evergreen} /> : null}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 16, justifyContent: 'center' }}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Privacy policy"
              onPress={() => void Linking.openURL('https://shapeward.app/privacy')}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.evergreen }]}>Privacy policy</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Terms"
              onPress={() => void Linking.openURL('https://shapeward.app/terms')}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.evergreen }]}>Terms</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
