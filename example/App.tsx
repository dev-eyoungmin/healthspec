import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { runConformanceSuite, type ConformanceReport } from '@healthspec/conformance';
import { HealthStore, isHealthError, type Availability } from '@healthspec/expo';
import { runSelfTest, selfTestRun, type SelfTestResult } from './src/selftest';
import { loadSummary, screenPermissions, type Summary } from './src/summary';

const store = HealthStore.default();

export default function App() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const state = await store.availability();
      setAvailability(state);
      if (state !== 'available') {
        setError(`Health data is ${state.replace('_', ' ')}.`);
        return;
      }
      await store.requestSupportedPermissions(screenPermissions);
      setSummary(await loadSummary(store));
    } catch (e) {
      setError(isHealthError(e) ? `${e.code}: ${e.message}` : String(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // `pnpm device:ios` opens healthspec-example://selftest?run=<id> and waits for the report (src/selftest.ts).
  const [selfTest, setSelfTest] = useState<{ run: string; result?: SelfTestResult } | null>(null);
  useEffect(() => {
    const start = (url: string | null | undefined) => {
      const run = selfTestRun(url);
      if (!run) return;
      setSelfTest({ run });
      void runSelfTest(store, run).then((result) => setSelfTest({ run, result }));
    };
    void Linking.getInitialURL().then(start);
    const subscription = Linking.addEventListener('url', ({ url }) => start(url));
    return () => subscription.remove();
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <Text style={styles.title}>Last 7 days</Text>
        <Text style={styles.subtitle}>
          Provider: {store.id} · {store.capabilities().types.length} types supported
        </Text>

        {error && (
          <View style={[styles.card, styles.errorCard]}>
            <Text style={styles.errorText}>{error}</Text>
            {/* not_installed and update_required are recoverable: Health Connect can be installed or updated. */}
            {(availability === 'not_installed' || availability === 'update_required') && (
              <Pressable onPress={() => void store.openInstaller()} style={styles.button}>
                <Text style={styles.buttonText}>{availability === 'not_installed' ? 'Install Health Connect' : 'Update Health Connect'}</Text>
              </Pressable>
            )}
            <Pressable onPress={refresh} style={styles.button}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </View>
        )}

        {!summary && !error && <ActivityIndicator style={styles.loading} />}

        {summary && (
          <>
            <View style={styles.row}>
              <Stat label="Heart rate" value={summary.latestHeartRateBpm} unit="bpm" />
              <Stat label="Weight" value={summary.latestWeightKg} unit="kg" />
              <Stat label="Last night" value={summary.lastNight?.hours ?? null} unit="h" />
            </View>

            <Section title="Daily activity">
              {summary.days.map((day) => (
                <View key={day.date} style={styles.dayRow}>
                  <Text style={styles.dayLabel}>{day.date.slice(5)}</Text>
                  <Text style={styles.dayValue}>{day.steps?.toLocaleString() ?? '—'} steps</Text>
                  <Text style={styles.dayMuted}>{day.distanceKm !== null ? `${day.distanceKm} km` : '—'}</Text>
                  <Text style={styles.dayMuted}>{day.activeKilocalories !== null ? `${day.activeKilocalories} kcal` : '—'}</Text>
                </View>
              ))}
            </Section>

            {summary.lastNight && (
              <Section title="Sleep stages">
                {summary.lastNight.stages.map((s) => (
                  <View key={s.stage} style={styles.dayRow}>
                    <Text style={styles.dayLabel}>{s.stage}</Text>
                    <Text style={styles.dayValue}>{s.minutes} min</Text>
                  </View>
                ))}
              </Section>
            )}

            {summary.workouts.length > 0 && (
              <Section title="Workouts">
                {summary.workouts.map((w) => (
                  <View key={w.start} style={styles.dayRow}>
                    <Text style={styles.dayLabel}>{w.activity.replace(/_/g, ' ')}</Text>
                    <Text style={styles.dayValue}>{w.minutes} min</Text>
                  </View>
                ))}
              </Section>
            )}

            {summary.unavailable.length > 0 && (
              <Section title="Not available on this platform">
                {summary.unavailable.map((s) => (
                  <View key={s.type} style={styles.dayRow}>
                    <Text style={styles.dayLabel}>{s.type}</Text>
                    <Text style={styles.dayMuted}>
                      {s.counterparts.length > 0 ? `try ${s.counterparts[0]!.type}` : 'not supported here'}
                    </Text>
                  </View>
                ))}
              </Section>
            )}
          </>
        )}

        {selfTest && (
          <Section title="Self-test">
            {!selfTest.result && <ActivityIndicator />}
            {selfTest.result && (
              <Text style={selfTest.result.error ? styles.errorText : styles.dayValue}>
                {selfTest.result.error ??
                  `read-only ${selfTest.result.readOnly?.conformant ? 'conformant' : 'not conformant'} · with writes ${selfTest.result.writes?.conformant ? 'conformant' : 'not conformant'}`}
              </Text>
            )}
          </Section>
        )}
        {availability === 'available' && <ConformancePanel />}
      </ScrollView>
    </View>
  );
}

/**
 * Runs the specification's conformance suite against the real provider on this device — the check a CI run over
 * fakes cannot make. The write run adds one weight entry and deletes it again.
 */
function ConformancePanel() {
  const [report, setReport] = useState<ConformanceReport | null>(null);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const run = async (readOnly: boolean) => {
    setRunning(true);
    setFailure(null);
    try {
      await store.requestSupportedPermissions({ read: ['steps', 'weight'], write: ['weight'] });
      setReport(await runConformanceSuite(store.provider, { readOnly, readableType: 'steps', writableType: 'weight' }));
    } catch (e) {
      setFailure(isHealthError(e) ? `${e.code}: ${e.message}` : String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Section title="Conformance">
      <View style={styles.row}>
        <Pressable disabled={running} onPress={() => void run(true)} style={styles.button}>
          <Text style={styles.buttonText}>Read-only run</Text>
        </Pressable>
        <Pressable disabled={running} onPress={() => void run(false)} style={styles.button}>
          <Text style={styles.buttonText}>Run with writes</Text>
        </Pressable>
      </View>
      {running && <ActivityIndicator />}
      {failure && <Text style={styles.errorText}>{failure}</Text>}
      {report && (
        <>
          <Text style={styles.dayValue}>
            {report.conformant ? 'Conformant' : 'Not conformant'} — {report.passed} passed · {report.failed} failed · {report.skipped} skipped
          </Text>
          {report.results
            .filter((r) => r.status !== 'passed')
            .map((r) => (
              <Text key={r.id} style={r.status === 'failed' ? styles.errorText : styles.dayMuted}>
                {r.status === 'failed' ? '✖' : '–'} {r.id} ({r.clause}){r.detail ? `: ${r.detail}` : ''}
              </Text>
            ))}
        </>
      )}
    </Section>
  );
}

function Stat({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {value ?? '—'}
        {value !== null && <Text style={styles.statUnit}> {unit}</Text>}
      </Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F7' },
  content: { padding: 20, paddingTop: 72, gap: 14 },
  title: { fontSize: 28, fontWeight: '700', color: '#152120' },
  subtitle: { fontSize: 13, color: '#6B7B79', marginBottom: 6 },
  loading: { marginTop: 40 },
  row: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#D5DEDC' },
  statLabel: { fontSize: 12, color: '#6B7B79', marginBottom: 4 },
  statValue: { fontSize: 22, fontWeight: '600', color: '#152120' },
  statUnit: { fontSize: 13, fontWeight: '400', color: '#6B7B79' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#D5DEDC', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#152120', marginBottom: 2 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayLabel: { width: 92, fontSize: 13, color: '#3E4E4C' },
  dayValue: { flex: 1, fontSize: 14, fontWeight: '500', color: '#152120' },
  dayMuted: { fontSize: 13, color: '#6B7B79' },
  errorCard: { borderColor: '#8F5E00', backgroundColor: '#FBF1DC' },
  errorText: { color: '#8F5E00', fontSize: 14 },
  button: { alignSelf: 'flex-start', backgroundColor: '#0E6F6A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  buttonText: { color: '#FFFFFF', fontWeight: '600' },
});
