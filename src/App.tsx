import { useEffect, useState } from "react";
import { Mark } from "@/components/Mark";
import { TabBar, type AppTab } from "@/components/TabBar";
import { DEMO_PROFILE } from "@/domain/profile";
import type { PlantProfile } from "@/domain/types";
import { haptic } from "@/platform/native";
import { clearLocalData, loadProfile, saveProfile } from "@/platform/storage";
import { AlertsScreen, deriveAlerts } from "@/screens/AlertsScreen";
import { DashboardScreen } from "@/screens/DashboardScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { InverterScreen } from "@/screens/InverterScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { SetupScreen } from "@/screens/SetupScreen";
import { WelcomeScreen } from "@/screens/WelcomeScreen";
import { useDashboard } from "@/state/useDashboard";

type Gate = "welcome" | "setup" | "app";

function AppShell({
  profile,
  onProfile,
  onSetup,
  onCleared,
}: {
  profile: PlantProfile;
  onProfile: (profile: PlantProfile) => void;
  onSetup: () => void;
  onCleared: () => void;
}) {
  const { model, error, loading, refreshing, secondsLeft, refreshNow } = useDashboard(profile, onProfile);
  const [tab, setTab] = useState<AppTab>("overview");
  const alerts = deriveAlerts(profile, model, error);

  return (
    <div className="flex h-dvh min-h-0 flex-col">
      <div className={`min-h-0 flex-1 ${tab === "overview" ? "overflow-hidden" : "overflow-y-auto"}`}>
        {tab === "overview" ? (
          <DashboardScreen
            profile={profile}
            model={model}
            error={error}
            loading={loading}
            refreshing={refreshing}
            secondsLeft={secondsLeft}
            onProfile={onProfile}
            onSettings={() => setTab("settings")}
            onConnect={onSetup}
            onRefresh={refreshNow}
          />
        ) : null}
        {tab === "history" ? <HistoryScreen profile={profile} model={model} error={error} onRefresh={refreshNow} /> : null}
        {tab === "inverter" ? <InverterScreen profile={profile} model={model} error={error} onRefresh={refreshNow} /> : null}
        {tab === "alerts" ? <AlertsScreen alerts={alerts} error={error} onRefresh={refreshNow} /> : null}
        {tab === "settings" ? (
          <SettingsScreen
            profile={profile}
            embedded
            onBack={() => setTab("overview")}
            onEdit={onSetup}
            onMode={(mode) => {
              void haptic("light");
              onProfile({ ...profile, mode });
            }}
            onClear={async () => {
              await clearLocalData();
              onCleared();
            }}
          />
        ) : null}
      </div>
      <TabBar tab={tab} onTab={setTab} alertCount={alerts.length} />
    </div>
  );
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [profile, setProfile] = useState<PlantProfile | null>(null);
  const [gate, setGate] = useState<Gate>("welcome");

  useEffect(() => {
    let alive = true;
    void loadProfile().then((stored) => {
      if (!alive) return;
      setProfile(stored);
      setGate(stored ? "app" : "welcome");
      setBooting(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function persist(next: PlantProfile, destination: Gate = "app") {
    setProfile(next);
    await saveProfile(next);
    setGate(destination);
  }

  if (booting) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="text-center">
          <Mark className="mx-auto size-16" />
          <p className="mt-4 text-2xl font-semibold">DeyeView</p>
        </div>
      </div>
    );
  }

  if (gate === "setup") {
    return (
      <SetupScreen
        initial={profile && (profile.appId || profile.mode === "deye") ? profile : null}
        onCancel={() => setGate(profile ? "app" : "welcome")}
        onSave={persist}
      />
    );
  }

  if (!profile || gate === "welcome") {
    return (
      <WelcomeScreen
        onConnect={() => {
          void haptic("light");
          setGate("setup");
        }}
        onDemo={() => {
          void haptic("success");
          void persist({ ...DEMO_PROFILE });
        }}
      />
    );
  }

  return (
    <AppShell
      profile={profile}
      onProfile={(next) => {
        setProfile(next);
        void saveProfile(next);
      }}
      onSetup={() => {
        void haptic("light");
        setGate("setup");
      }}
      onCleared={() => {
        setProfile(null);
        setGate("welcome");
      }}
    />
  );
}
