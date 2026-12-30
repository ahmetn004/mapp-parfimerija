// Customer sign-in and registration through mapp-backend (/api/auth/login, /api/auth/register).
// Admins sign in here too: the role on their profile opens the admin panel.
import { useRef, useState } from "react";
import { Animated, Text, View } from "react-native";
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Phone,
  UserRound,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react-native";
import { errorMessage, isApiError, type User } from "../api";
import type { LegalId } from "../data/legal";
import { Appear, Press, RevealText, Screen, native } from "../components/motion";
import { useStore, type Route, type RouteName } from "../state/store";
import { c, PAD, sansW, t } from "../theme/theme";
import { Button, Field, TopBar } from "../components/ui";
import { Legal, LegalLink } from "./legal";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()/-]{6,20}$/;
const MIN_PASSWORD = 8; // backend: password min 8

const firstName = (u: User) => u.name.split(" ")[0] || u.email;

function useShake() {
  const x = useRef(new Animated.Value(0)).current;
  const run = () =>
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((toValue) =>
        Animated.timing(x, { toValue, duration: 55, useNativeDriver: native }),
      ),
    ).start();
  return [x, run] as const;
}

// Screens a guest is sent to sign in for, and returns to afterwards.
const returnable: RouteName[] = ["checkout", "orders"];

/** Where to go after signing in: an admin to the panel, others to the screen that asked for it, or back. */
function useFinish(returnTo?: string) {
  const { replace, back, reset, toast } = useStore();
  return (u: User) => {
    toast(`Zdravo, ${firstName(u)}!`);
    if (u.isAdmin) return reset([{ name: "profile" }, { name: "admin" }]);
    const target = returnable.find((r) => r === returnTo);
    if (target) replace({ name: target });
    else back();
  };
}

function PasswordToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <Press
      onPress={onToggle}
      accessibilityLabel={show ? "Sakrij lozinku" : "Prikaži lozinku"}
      style={{ padding: 6 }}
    >
      {show ? <EyeOff size={19} color={c.muted} /> : <Eye size={19} color={c.muted} />}
    </Press>
  );
}

function Intro({
  icon: I,
  eyebrow,
  title,
  text,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <>
      <Appear
        style={{
          width: 76,
          height: 76,
          borderRadius: 38,
          backgroundColor: c.goldSoft,
          borderWidth: 1,
          borderColor: c.goldLine,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <I size={32} color={c.gold} strokeWidth={1.4} />
      </Appear>
      <View style={{ gap: 10 }}>
        <Appear delay={120}>
          <Text style={t.eyebrow}>{eyebrow}</Text>
        </Appear>
        <RevealText text={title} style={t.h1} accent={t.accent} delay={150} />
        <Appear delay={400}>
          <Text style={t.sub}>{text}</Text>
        </Appear>
      </View>
    </>
  );
}

function SwitchLink({ text, action, to }: { text: string; action: string; to: Route }) {
  const { replace } = useStore();
  return (
    <Appear delay={800} style={{ alignItems: "center" }}>
      <Press
        onPress={() => replace(to)}
        accessibilityLabel={action}
        style={{ flexDirection: "row", gap: 6, padding: 10 }}
      >
        <Text style={t.small}>{text}</Text>
        <Text style={[t.small, { color: c.gold, fontFamily: sansW("700") }]}>{action}</Text>
      </Press>
    </Appear>
  );
}

/* ---------- Login ---------- */

export function Login({ returnTo }: { returnTo?: string }) {
  const { login } = useStore();
  const finish = useFinish(returnTo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, runShake] = useShake();
  const fail = (message: string) => {
    setError(message);
    runShake();
  };
  async function submit() {
    if (busy) return;
    if (!EMAIL.test(email.trim())) return fail("Unesi ispravan email.");
    if (!password) return fail("Unesi lozinku.");
    setBusy(true);
    setError("");
    try {
      finish(await login(email, password));
    } catch (e) {
      setBusy(false);
      fail(errorMessage(e));
    }
  }
  const checkout = returnTo === "checkout";
  return (
    <Screen header={<TopBar />} contentStyle={{ padding: PAD + 4, paddingTop: 36, gap: 18 }}>
      <Intro
        icon={UserRound}
        eyebrow={checkout ? "Još jedan korak" : "Tvoj račun"}
        title={"Prijava u *Dekantce*"}
        text={
          checkout
            ? "Prijavi se da završiš narudžbu. Korpa te čeka."
            : "Prijavi se da naručiš i pratiš svoje narudžbe."
        }
      />
      <Animated.View style={{ gap: 14, transform: [{ translateX: shake }] }}>
        <Appear delay={500}>
          <Field
            label="Email"
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="ime@primjer.com"
          />
        </Appear>
        <Appear delay={600}>
          <Field
            label="Lozinka"
            icon={Lock}
            value={password}
            onChangeText={setPassword}
            secure={!show}
            autoCapitalize="none"
            right={<PasswordToggle show={show} onToggle={() => setShow(!show)} />}
          />
        </Appear>
        {!!error && (
          <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
            {error}
          </Text>
        )}
      </Animated.View>
      <Appear delay={700}>
        <Button
          label={busy ? "Prijava…" : "Prijavi se"}
          icon={busy ? undefined : LogIn}
          disabled={busy}
          onPress={submit}
        />
      </Appear>
      <SwitchLink
        text="Nemaš račun?"
        action="Registruj se"
        to={{ name: "register", id: returnTo }}
      />
    </Screen>
  );
}

/* ---------- Registration ---------- */

type Form = { name: string; email: string; phone: string; password: string };
type Errors = Partial<Record<keyof Form | "accepted", string>>;
// Backend field names in validation errors → form fields.
const serverField: Record<string, keyof Form> = {
  full_name: "name",
  email: "email",
  phone: "phone",
  password: "password",
};
const fieldMessage: Record<keyof Form, string> = {
  name: "Provjeri ime i prezime.",
  email: "Provjeri email.",
  phone: "Provjeri broj telefona.",
  password: `Lozinka mora imati najmanje ${MIN_PASSWORD} znakova.`,
};

export function Register({ returnTo }: { returnTo?: string }) {
  const { register, replace, toast } = useStore();
  const finish = useFinish(returnTo);
  const [form, setForm] = useState<Form>({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [legal, setLegal] = useState<LegalId | null>(null);
  const [shake, runShake] = useShake();
  const toggleAccepted = () => {
    setAccepted(!accepted);
    setErrors({ ...errors, accepted: undefined });
  };
  const set = (k: keyof Form) => (v: string) => setForm({ ...form, [k]: v });

  function validate() {
    const e: Errors = {};
    const name = form.name.trim();
    if (name.length < 2) e.name = "Unesi ime i prezime.";
    else if (name.length > 120) e.name = "Ime može imati najviše 120 znakova.";
    if (!EMAIL.test(form.email.trim())) e.email = "Unesi ispravan email.";
    if (form.phone.trim() && !PHONE.test(form.phone.trim()))
      e.phone = "Unesi ispravan broj telefona ili ostavi prazno.";
    if (form.password.length < MIN_PASSWORD)
      e.password = `Lozinka mora imati najmanje ${MIN_PASSWORD} znakova.`;
    if (!accepted) e.accepted = "Za račun je potrebno prihvatiti Uslove korištenja i EULA.";
    return e;
  }

  async function submit() {
    if (busy) return;
    const e = validate();
    setErrors(e);
    setError("");
    if (Object.keys(e).length) return runShake();
    setBusy(true);
    try {
      const u = await register(form);
      if (u) return finish(u);
      // The account exists but signing in failed (e.g. the connection dropped).
      toast("Račun je napravljen. Prijavi se.");
      replace({ name: "login", id: returnTo });
    } catch (err) {
      setBusy(false);
      if (!isApiError(err)) return setError(errorMessage(err));
      const fields: Errors = {};
      for (const f of err.errors) {
        const k = serverField[f.path];
        if (k) fields[k] = fieldMessage[k];
      }
      if (err.status === 409) fields.email = errorMessage(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? "" : errorMessage(err));
      runShake();
    }
  }

  // Shown in place of the form, so that nothing typed is lost.
  if (legal) return <Legal id={legal} onBack={() => setLegal(null)} />;
  return (
    <Screen header={<TopBar />} contentStyle={{ padding: PAD + 4, paddingTop: 36, gap: 18 }}>
      <Intro
        icon={UserRoundPlus}
        eyebrow="Novi račun"
        title={"Napravi *račun*"}
        text="Za narudžbe, praćenje pošiljki i tvoje omiljene mirise."
      />
      <Animated.View style={{ gap: 14, transform: [{ translateX: shake }] }}>
        <Appear delay={450}>
          <Field
            label="Ime i prezime"
            icon={UserRound}
            value={form.name}
            onChangeText={set("name")}
            error={errors.name}
            autoCapitalize="words"
          />
        </Appear>
        <Appear delay={520}>
          <Field
            label="Email"
            icon={Mail}
            value={form.email}
            onChangeText={set("email")}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="ime@primjer.com"
          />
        </Appear>
        <Appear delay={590}>
          <Field
            label="Telefon (opcionalno)"
            icon={Phone}
            value={form.phone}
            onChangeText={set("phone")}
            error={errors.phone}
            keyboardType="phone-pad"
          />
        </Appear>
        <Appear delay={660}>
          <Field
            label={`Lozinka (najmanje ${MIN_PASSWORD} znakova)`}
            icon={Lock}
            value={form.password}
            onChangeText={set("password")}
            error={errors.password}
            secure={!show}
            autoCapitalize="none"
            right={<PasswordToggle show={show} onToggle={() => setShow(!show)} />}
          />
        </Appear>
        <Appear delay={700} style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 4 }}>
            <Press
              onPress={toggleAccepted}
              accessibilityRole="checkbox"
              aria-checked={accepted}
              accessibilityLabel="Prihvatam Uslove korištenja i EULA"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: errors.accepted ? c.danger : accepted ? c.gold : c.faint,
                  backgroundColor: accepted ? c.gold : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {accepted && <Check size={15} color={c.onGold} strokeWidth={3} />}
              </View>
            </Press>
            <Text style={[t.small, { flex: 1, paddingTop: 11, lineHeight: 21 }]}>
              <Text onPress={toggleAccepted}>Prihvatam </Text>
              <LegalLink id="terms" label="Uslove korištenja" onOpen={setLegal} /> i{" "}
              <LegalLink id="eula" label="EULA" onOpen={setLegal} />. Kako koristimo tvoje podatke
              piše u <LegalLink id="privacy" label="Politici privatnosti" onOpen={setLegal} />.
            </Text>
          </View>
          {!!errors.accepted && (
            <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
              {errors.accepted}
            </Text>
          )}
        </Appear>
        {!!error && (
          <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
            {error}
          </Text>
        )}
      </Animated.View>
      <Appear delay={740}>
        <Button
          label={busy ? "Pravimo račun…" : "Napravi račun"}
          icon={busy ? undefined : UserRoundPlus}
          disabled={busy}
          onPress={submit}
        />
      </Appear>
      <SwitchLink
        text="Već imaš račun?"
        action="Prijavi se"
        to={{ name: "login", id: returnTo }}
      />
    </Screen>
  );
}
