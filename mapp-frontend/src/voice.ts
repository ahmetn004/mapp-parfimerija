// Recording a spoken message for the AI advisor (expo-audio), on the phone and in the web preview.
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Platform } from "react-native";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";

export const MAX_SECONDS = 60;
const MIN_MS = 700;

// Speech needs neither stereo nor a high bit rate; a full minute stays around 0.5 MB.
const options = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  web: { ...RecordingPresets.HIGH_QUALITY.web, bitsPerSecond: 64000 },
};

/** denied: refused just now; blocked: the system no longer asks, only the settings can allow it. */
export type VoiceProblem = "denied" | "blocked" | "failed" | "short";
export const voiceMessage: Record<VoiceProblem, string> = {
  denied: "Bez pristupa mikrofonu ne mogu te čuti. Možeš mi i dalje pisati.",
  blocked:
    Platform.OS === "web"
      ? "Mikrofon je blokiran. Dozvoli ga u postavkama preglednika za ovu stranicu."
      : "Mikrofon je blokiran. Dozvoli ga u postavkama telefona.",
  failed: "Snimanje nije uspjelo. Pokušaj ponovo.",
  short: "Snimak je prekratak. Dodirni mikrofon, reci šta tražiš, pa pošalji.",
};
export const openSettings = () => void Linking.openSettings().catch(() => undefined);

/** Microphone recorder. The system asks for permission on the first start(). */
export function useVoice(onFull: () => void) {
  const recorder = useAudioRecorder(options);
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const startedAt = useRef(0);
  const alive = useRef(true);
  const full = useRef(onFull);
  useEffect(() => {
    full.current = onFull;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      // The recorder itself is released by useAudioRecorder.
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => {
      const s = Math.floor((Date.now() - startedAt.current) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) {
        clearInterval(timer);
        full.current();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [phase]);

  const start = useCallback(async (): Promise<VoiceProblem | null> => {
    setPhase("starting");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!alive.current) return null;
      if (!permission.granted) {
        setPhase("idle");
        return permission.canAskAgain ? "denied" : "blocked";
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      // The screen was left while the recorder was getting ready.
      if (!alive.current) return null;
      recorder.record();
      startedAt.current = Date.now();
      setSeconds(0);
      setPhase("recording");
      return null;
    } catch {
      if (alive.current) setPhase("idle");
      return "failed";
    }
  }, [recorder]);

  /** Stops the microphone and returns the file, or a problem when there is nothing to send. */
  const stop = useCallback(async (): Promise<{ uri: string } | VoiceProblem> => {
    const length = Date.now() - startedAt.current;
    try {
      await recorder.stop();
      // Otherwise iOS keeps playing other apps' sound through the earpiece.
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      if (length < MIN_MS) return "short";
      return recorder.uri ? { uri: recorder.uri } : "failed";
    } catch {
      return "failed";
    } finally {
      if (alive.current) setPhase("idle");
    }
  }, [recorder]);

  return { phase, seconds, start, stop };
}
