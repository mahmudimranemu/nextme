import {
  aiTotals,
  scaleAiItem,
  SLOT_LABELS,
  type FoodLogEntry,
  type FoodLogItem,
  type MealSlot,
  type Portion,
} from '@nextme/domain';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, t } from '../onboarding/stitch';
import { MealThumb } from '../meals/mealImages';
import { useBottomInset } from '../../lib/theme';
import { c, card, limeSoft } from '../today/components';
import { SEED_MEALS } from '../today/mealCatalogue';
import { newId, useTodayStore } from '../today/store';
import type { TodayView } from '../today/useToday';

// D1 log sheet, D2/D4 AI result, D3 camera, D5 limit, J2 failure.
// Stitch-matched; AI results always ranges, confirm before save.

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export function LogSheet(props: {
  visible: boolean;
  view: TodayView;
  /** Guest mode: AI actions need a free account — show lock hints up front. */
  guestMode?: boolean;
  photoLeft: number | null;
  menuLeft: number | null;
  onClose: () => void;
  onText: (text: string, slot: MealSlot) => void;
  onPhoto: (slot: MealSlot) => void;
  onMenu: (slot: MealSlot) => void;
  onQuickAdd: (entry: FoodLogEntry) => void;
  onWater: () => void;
}) {
  const bottomInset = useBottomInset();
  const [slot, setSlot] = useState<MealSlot>(props.view.next?.slot ?? 'lunch');
  const [text, setText] = useState('');
  const [micHint, setMicHint] = useState(false);
  const favourites = useTodayStore((s) => s.favourites);
  const days = useTodayStore((s) => s.days);
  const recents = Object.values(days)
    .flatMap((d) => d.logs)
    .slice(-3)
    .reverse();
  const favMeals = SEED_MEALS.filter((m) => favourites.includes(m.id)).slice(0, 3);

  const quickEntry = (
    name: string,
    kcal: number,
    proteinG: number,
    carbsG: number,
    fatG: number,
    fibreG: number,
    source: FoodLogEntry['source'],
    recipeId?: string,
  ): FoodLogEntry => ({
    id: newId(),
    date: props.view.date,
    slot,
    source,
    items: [
      {
        name,
        portion: 'M',
        kcalLow: Math.round(kcal * 0.95),
        kcalHigh: Math.round(kcal * 1.05),
        kcal,
        proteinG,
        carbsG,
        fatG,
        fibreG,
        confidence: 'medium',
      },
    ],
    totalKcal: kcal,
    recipeId,
    createdAt: new Date().toISOString(),
  });

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={styles.contextRow}>
          <View style={styles.contextPill}>
            <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Quick log</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onClose}
            style={styles.closeCircle}
          >
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.sheet, { paddingBottom: 24 + bottomInset }]}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ gap: 16, paddingBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {SLOTS.map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityLabel={SLOT_LABELS[s]}
                    accessibilityState={{ selected: slot === s }}
                    onPress={() => setSlot(s)}
                    style={[
                      styles.slotChip,
                      slot === s && { backgroundColor: c.evergreen, borderColor: c.evergreen },
                    ]}
                  >
                    <Text style={[t.labelSm, { color: slot === s ? '#FFFFFF' : c.ink }]}>
                      {SLOT_LABELS[s]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.textInputWrap}>
                <TextInput
                  accessibilityLabel="Describe what you ate"
                  value={text}
                  onChangeText={setText}
                  placeholder="Tell us what you ate… e.g. chicken wrap and a latte"
                  placeholderTextColor={c.slate}
                  style={[t.body, { flex: 1, minHeight: 48 }]}
                  returnKeyType="done"
                  onSubmitEditing={() => text.trim() && props.onText(text.trim(), slot)}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Voice input"
                  onPress={() => setMicHint(true)}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="microphone-outline" size={22} color={c.slate} />
                </Pressable>
              </View>
              {micHint ? (
                <Text style={t.caption}>Voice logging is coming soon — type it for now.</Text>
              ) : null}
              {props.guestMode ? (
                <View style={styles.guestHint}>
                  <Icon name="lock-outline" size={16} color={c.evergreen} />
                  <Text style={[t.caption, { flex: 1 }]}>
                    AI text, photo and menu logging need a free account. Recents, favourites and
                    water below work without one — any time of day.
                  </Text>
                </View>
              ) : null}
              {text.trim() ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Log by text"
                  onPress={() => props.onText(text.trim(), slot)}
                  style={styles.primaryButton}
                >
                  <Text style={t.labelLg}>
                    {props.guestMode ? 'Log by text · free account' : 'Log by text'}
                  </Text>
                </Pressable>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Take a photo of your food"
                  onPress={() => props.onPhoto(slot)}
                  style={styles.actionTile}
                >
                  <Icon name="camera-outline" size={28} color={c.evergreen} />
                  <Text style={t.labelLg}>Take a photo</Text>
                  <Text style={t.caption}>
                    {props.guestMode
                      ? 'Free account needed'
                      : props.photoLeft == null
                        ? 'Unlimited with Premium'
                        : `${props.photoLeft} free photos left today`}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Scan a menu"
                  onPress={() => props.onMenu(slot)}
                  style={styles.actionTile}
                >
                  <Icon name="book-open-variant" size={28} color={c.evergreen} />
                  <Text style={t.labelLg}>Scan a menu</Text>
                  <Text style={t.caption}>
                    {props.guestMode
                      ? 'Free account needed'
                      : props.menuLeft == null
                        ? 'Unlimited with Premium'
                        : `${props.menuLeft} free scan left this week`}
                  </Text>
                </Pressable>
              </View>
              {recents.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={t.title}>Recent</Text>
                  {recents.map((log) => (
                    <View key={log.id} style={styles.quickRow}>
                      <MealThumb recipeId={log.recipeId} name={log.items[0]?.name} size={48} />
                      <View style={{ flex: 1 }}>
                        <Text style={t.body}>{log.items[0]?.name}</Text>
                        <Text style={t.caption}>
                          {log.items[0]?.kcalLow}–{log.items[0]?.kcalHigh} kcal
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${log.items[0]?.name} again`}
                        onPress={() =>
                          props.onQuickAdd({
                            ...log,
                            id: newId(),
                            date: props.view.date,
                            slot,
                            source: 'recent',
                            createdAt: new Date().toISOString(),
                          })
                        }
                        style={styles.addCircle}
                      >
                        <Icon name="plus" size={20} color={c.evergreen} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {favMeals.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={t.title}>Favourites</Text>
                  {favMeals.map((meal) => (
                    <View key={meal.id} style={styles.quickRow}>
                      <MealThumb id={meal.id} name={meal.title} size={48} />
                      <View style={{ flex: 1 }}>
                        <Text style={t.body}>{meal.title}</Text>
                        <Text style={t.caption}>
                          {Math.round(meal.kcal * 0.95)}–{Math.round(meal.kcal * 1.05)} kcal
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${meal.title}`}
                        onPress={() =>
                          props.onQuickAdd(
                            quickEntry(
                              meal.title,
                              meal.kcal,
                              meal.proteinG,
                              meal.carbsG,
                              meal.fatG,
                              meal.fibreG,
                              'favourite',
                              meal.id,
                            ),
                          )
                        }
                        style={styles.addCircle}
                      >
                        <Icon name="plus" size={20} color={c.evergreen} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add one glass of water"
                onPress={props.onWater}
                style={styles.waterButton}
              >
                <Icon name="water" size={20} color="#38BDF8" />
                <Text style={[t.labelLg, { color: c.evergreen }]}>+1 glass water</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function AiResultSheet(props: {
  visible: boolean;
  title: string;
  subtitle: string;
  items: FoodLogItem[];
  slot: MealSlot;
  photoUri?: string;
  onClose: () => void;
  onSave: (items: FoodLogItem[]) => void;
  onRetake?: () => void;
  onEditText?: () => void;
}) {
  const bottomInset = useBottomInset();
  const [items, setItems] = useState<FoodLogItem[]>(props.items);
  React.useEffect(() => {
    if (props.visible) setItems(props.items);
  }, [props.visible, props.items]);
  const totals = aiTotals(items);
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        {props.photoUri ? (
          <Image
            source={{ uri: props.photoUri }}
            style={styles.resultPhoto}
            resizeMode="cover"
            accessibilityLabel="Your food photo"
          />
        ) : null}
        <View style={styles.contextRow}>
          <View style={styles.contextPill}>
            <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{props.title}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onClose}
            style={styles.closeCircle}
          >
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.sheet, { paddingBottom: 24 + bottomInset }]}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ gap: 12, paddingBottom: 8 }}>
              <View>
                <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>
                  {props.photoUri ? `We found ${items.length} items` : "Here's what we understood"}
                </Text>
                <Text style={t.bodySlate}>{props.subtitle}</Text>
              </View>
              {items.map((item, idx) => (
                <View key={`${item.name}-${idx}`} style={styles.itemRow}>
                  <MealThumb name={item.name} size={48} radius={12} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={t.body}>{item.name}</Text>
                    <Text style={t.caption}>
                      {item.kcalLow}–{item.kcalHigh} kcal
                    </Text>
                  </View>
                  <View style={styles.segmented}>
                    {(['S', 'M', 'L'] as Portion[]).map((p) => (
                      <Pressable
                        key={p}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.name} portion ${p}`}
                        accessibilityState={{ selected: item.portion === p }}
                        onPress={() =>
                          setItems((prev) =>
                            prev.map((it, i) => (i === idx ? scaleAiItem(it, p) : it)),
                          )
                        }
                        style={[
                          styles.segment,
                          item.portion === p && { backgroundColor: c.evergreen },
                        ]}
                      >
                        <Text
                          style={[
                            t.labelSm,
                            { color: item.portion === p ? '#FFFFFF' : c.slate },
                          ]}
                        >
                          {p}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
              <View style={styles.totalBar}>
                <Text style={[t.labelLg, { flex: 1 }]}>
                  {totals.kcalLow}–{totals.kcalHigh} kcal · we'll log {totals.kcal}
                </Text>
                <Text style={t.caption}>
                  P {totals.proteinG} g · C {totals.carbsG} g · F {totals.fatG} g
                </Text>
              </View>
              {props.photoUri ? (
                <Text style={t.caption}>
                  Photos can't be exact. Adjust portions for a better estimate.
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Save to ${SLOT_LABELS[props.slot]}`}
                onPress={() => props.onSave(items)}
                style={styles.primaryButton}
              >
                <Text style={t.labelLg}>Save to {SLOT_LABELS[props.slot].toLowerCase()}</Text>
              </Pressable>
              {props.onRetake ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retake photo"
                  onPress={props.onRetake}
                  style={styles.textButton}
                >
                  <Text style={[t.labelSm, { color: c.evergreen }]}>Retake</Text>
                </Pressable>
              ) : null}
              {props.onEditText ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit text"
                  onPress={props.onEditText}
                  style={styles.textButton}
                >
                  <Text style={[t.labelSm, { color: c.evergreen }]}>Edit text</Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function CameraCapture(props: {
  visible: boolean;
  mode: 'photo' | 'menu';
  contextLabel: string;
  hint: string;
  footerLabel: string;
  onClose: () => void;
  onCapture: (base64: string, uri: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const process = async (uri: string) => {
    setBusy(true);
    setCameraError(null);
    try {
      const resized = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1024 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (resized.base64) props.onCapture(resized.base64, resized.uri);
      else setCameraError('That photo could not be read. Try again or upload another.');
    } catch {
      setCameraError('That photo could not be read. Try again or upload another.');
    } finally {
      setBusy(false);
    }
  };

  const shoot = async () => {
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.85 });
      if (photo?.uri) await process(photo.uri);
      else setCameraError('Camera did not capture. Try again or upload a photo.');
    } catch {
      setCameraError('Camera did not capture. Try again or upload a photo.');
    }
  };

  const pick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      const asset = result.assets?.[0];
      if (asset?.uri) await process(asset.uri);
    } catch {
      setCameraError('Photo library could not be opened. Try the camera instead.');
    }
  };

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <View style={{ flex: 1, backgroundColor: c.ink }}>
        {permission?.granted ? (
          <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
        ) : (
          <View style={styles.cameraFallback}>
            <Icon name="camera-outline" size={48} color="#FFFFFF" />
            <Text style={[t.body, { color: '#FFFFFF', textAlign: 'center' }]}>
              NextMe needs camera access to log food photos. Photos are analysed and
              deleted — never stored.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Allow camera access"
              onPress={() =>
                permission && !permission.canAskAgain
                  ? void Linking.openSettings()
                  : void requestPermission()
              }
              style={[styles.primaryButton, { paddingHorizontal: 24 }]}
            >
              <Text style={t.labelLg}>
                {permission && !permission.canAskAgain ? 'Open settings' : 'Allow camera'}
              </Text>
            </Pressable>
            <Text style={[t.caption, { color: '#FFFFFF', textAlign: 'center' }]}>
              Or use Upload photo below — no camera needed.
            </Text>
          </View>
        )}
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <View style={styles.cameraTop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close camera"
              onPress={props.onClose}
              style={styles.closeCircle}
            >
              <Icon name="close" size={20} color="#FFFFFF" />
            </Pressable>
            <Text style={[t.labelLg, { color: '#FFFFFF' }]}>
              {props.mode === 'menu' ? 'Scan a menu' : 'Log a photo'}
            </Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={{ alignItems: 'center', marginTop: 8 }}>
            <View style={styles.contextPill}>
              <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{props.contextLabel}</Text>
            </View>
          </View>
          <View style={styles.frameWrap}>
            <View style={styles.frame}>
              {props.mode === 'menu' ? <View style={styles.scanLine} /> : null}
            </View>
            <Text style={[t.body, { color: '#FFFFFF', textAlign: 'center' }]}>{props.hint}</Text>
          </View>
          {cameraError ? (
            <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 8 }}>
              <View style={styles.contextPill}>
                <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{cameraError}</Text>
              </View>
            </View>
          ) : null}
          <View style={styles.cameraBottom}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upload photo from library"
              onPress={() => void pick()}
              style={styles.uploadButton}
            >
              <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Upload photo</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Take photo"
              disabled={busy || !permission?.granted}
              onPress={() => void shoot()}
              style={styles.shutter}
            >
              {busy ? <ActivityIndicator color={c.ink} /> : <View style={styles.shutterInner} />}
            </Pressable>
            <Text style={[t.caption, { color: '#FFFFFF', minWidth: 92, textAlign: 'center' }]}>
              {props.footerLabel}
            </Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function LimitSheet(props: {
  visible: boolean;
  kind: 'photo' | 'menu';
  name: string;
  onClose: () => void;
  onUpgrade: () => void;
  onTextInstead?: () => void;
}) {
  const bottomInset = useBottomInset();
  const isPhoto = props.kind === 'photo';
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={styles.contextRow}>
          <View style={styles.contextPill}>
            <Text style={[t.labelSm, { color: '#FFFFFF' }]}>
              {isPhoto ? 'Photo log' : 'Menu scan'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onClose}
            style={styles.closeCircle}
          >
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.sheet, { alignItems: 'center', gap: 12, paddingBottom: 24 + bottomInset }]}>
          <View style={styles.handle} />
          <View style={styles.limitIcon}>
            <Icon
              name={isPhoto ? 'camera-outline' : 'book-open-variant'}
              size={36}
              color={c.evergreen}
            />
            <View style={styles.sparkle}>
              <Icon name="auto-fix" size={14} color={c.ink} />
            </View>
          </View>
          <Text style={[t.headline, { fontSize: 22, lineHeight: 28, textAlign: 'center' }]}>
            {isPhoto ? `You're on a roll, ${props.name}` : 'Eating out again? Nice.'}
          </Text>
          <Text style={[t.bodySlate, { textAlign: 'center' }]}>
            {isPhoto
              ? "You've used today's 3 free photo logs. Keep logging by text for free, or go unlimited."
              : 'Your free menu scan resets on Monday. Premium gives you unlimited scans every time you eat out.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try Premium free for 7 days"
            onPress={props.onUpgrade}
            style={styles.primaryButton}
          >
            <Text style={t.labelLg}>Try Premium free for 7 days</Text>
          </Pressable>
          {props.onTextInstead ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log by text instead"
              onPress={props.onTextInstead}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.evergreen }]}>Log by text instead</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={props.onClose}
            style={styles.textButton}
          >
            <Text style={[t.labelSm, { color: c.slate }]}>Not now</Text>
          </Pressable>
          {!isPhoto ? (
            <Text style={t.caption}>You can still log your meal by text for free.</Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export function AiFailureSheet(props: {
  visible: boolean;
  notConfigured: boolean;
  onClose: () => void;
  onText: (text: string) => void;
  onRetake?: () => void;
}) {
  const bottomInset = useBottomInset();
  const [text, setText] = useState('');
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { alignItems: 'center', gap: 12, paddingBottom: 24 + bottomInset }]}>
          <View style={styles.handle} />
          <View style={styles.limitIcon}>
            <Icon name="magnify" size={36} color={c.evergreen} />
          </View>
          <Text style={[t.headline, { fontSize: 22, lineHeight: 28, textAlign: 'center' }]}>
            We couldn't quite see that one
          </Text>
          <Text style={[t.bodySlate, { textAlign: 'center' }]}>
            {props.notConfigured
              ? 'AI logging is not switched on yet. Tell us what you ate and we will log it by text instead.'
              : 'Try a clearer photo from above, or tell us what it is.'}
          </Text>
          <View style={[styles.textInputWrap, { width: '100%' }]}>
            <TextInput
              accessibilityLabel="Type what you ate"
              value={text}
              onChangeText={setText}
              placeholder="Type what you ate"
              placeholderTextColor={c.slate}
              style={[t.body, { flex: 1, minHeight: 48 }]}
            />
            <Icon name="microphone-outline" size={22} color={c.slate} />
          </View>
          {props.onRetake ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retake photo"
              onPress={props.onRetake}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>Retake photo</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log by text"
            disabled={!text.trim()}
            onPress={() => text.trim() && props.onText(text.trim())}
            style={[styles.primaryButton, !text.trim() && { opacity: 0.5 }]}
          >
            <Text style={t.labelLg}>Log by text</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={props.onClose}
            style={styles.textButton}
          >
            <Text style={[t.labelSm, { color: c.slate }]}>Not now</Text>
          </Pressable>
          <Text style={t.caption}>This didn't use one of your free photo logs.</Text>
        </View>
      </View>
    </Modal>
  );
}

/** Guest gate for AI logging: a proper top sheet (never an inline card
 *  behind the quick-log modal — that stacking made taps look dead). */
export function GuestAiPromptSheet(props: {
  visible: boolean;
  onClose: () => void;
  onCreateAccount: () => void;
}) {
  const bottomInset = useBottomInset();
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="slide"
      onRequestClose={props.onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.contextRow}>
          <View style={styles.contextPill}>
            <Text style={[t.labelSm, { color: '#FFFFFF' }]}>AI logging</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onClose}
            style={styles.closeCircle}
          >
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.sheet, { gap: 12, paddingBottom: 24 + bottomInset }]}>
          <View style={styles.handle} />
          <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>
            Create a free account to use AI logging
          </Text>
          <Text style={t.bodySlate}>
            AI text, photo and menu logging run on your account quota, so they need a free
            account. Your guest plan and logs move over — nothing is lost.
          </Text>
          {[
            'Back up your plan online — never lose your progress',
            'Snap a photo, we estimate the calories',
            'Your streak and future body stay safe and in sync',
          ].map((benefit) => (
            <View key={benefit} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="check-circle" size={18} color={c.evergreen} />
              <Text style={[t.body, { flex: 1 }]}>{benefit}</Text>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create free account"
            onPress={props.onCreateAccount}
            style={styles.primaryButton}
          >
            <Text style={t.labelLg}>Create free account</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={props.onClose}
            style={styles.textButton}
          >
            <Text style={[t.labelSm, { color: c.evergreen }]}>Not now</Text>
          </Pressable>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            One-tap meals, recents, water and weigh-ins keep working without an account — any
            time of day.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

export function LoadingOverlay(props: { label: string }) {
  return (
    <View style={styles.loadingOverlay} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={c.evergreen} />
      <Text style={[t.body, { color: '#FFFFFF' }]}>{props.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,32,28,0.4)', justifyContent: 'flex-end' },
  contextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  contextPill: {
    backgroundColor: 'rgba(20,32,28,0.8)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  closeCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '90%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: c.line,
    alignSelf: 'center',
    marginBottom: 16,
  },
  slotChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
  },
  textInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  actionTile: {
    flex: 1,
    ...card,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 16,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...card,
    paddingVertical: 12,
  },
  addCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.evergreenTint,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  waterButton: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: c.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resultPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 280,
    opacity: 0.85,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...card,
    paddingVertical: 12,
  },
  itemIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    padding: 2,
  },
  segment: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    minHeight: 44,
    justifyContent: 'center',
  },
  totalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: limeSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  cameraFallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 32,
  },
  cameraTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  frameWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  frame: {
    width: '100%',
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 28,
    justifyContent: 'center',
  },
  scanLine: { height: 3, backgroundColor: c.lime, marginHorizontal: 16, borderRadius: 999 },
  cameraBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  uploadButton: {
    minHeight: 44,
    minWidth: 92,
    borderRadius: 999,
    backgroundColor: 'rgba(20,32,28,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 999,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 56, height: 56, borderRadius: 999, backgroundColor: '#FFFFFF' },
  limitIcon: {
    width: 76,
    height: 76,
    borderRadius: 999,
    backgroundColor: limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: c.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(20,32,28,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    zIndex: 50,
  },
});
