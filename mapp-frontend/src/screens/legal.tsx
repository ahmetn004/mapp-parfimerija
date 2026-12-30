// Terms of use, privacy policy and EULA. The texts are in src/data/legal.ts.
import { Text, View } from "react-native";
import { legalDocs, type LegalId } from "../data/legal";
import { Screen } from "../components/motion";
import { c, PAD, sansW, t } from "../theme/theme";
import { TopBar } from "../components/ui";

/** onBack: for screens that show a document in place, so that what was typed there is kept. */
export function Legal({ id, onBack }: { id: string; onBack?: () => void }) {
  const doc = legalDocs[id as LegalId] ?? legalDocs.terms;
  return (
    <Screen
      header={<TopBar title={doc.title} onBack={onBack} />}
      contentStyle={{ padding: PAD + 4, paddingTop: 28, paddingBottom: 48, gap: 28 }}
    >
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={t.h1}>
          {doc.heading.split("*").map((part, i) => (
            <Text key={i} style={i % 2 ? t.accent : undefined}>
              {part}
            </Text>
          ))}
        </Text>
        <Text style={t.sub}>{doc.intro}</Text>
        <Text style={t.small}>Posljednja izmjena: {doc.updated}</Text>
      </View>
      {doc.sections.map((s, i) => (
        <View key={s.title} style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={t.h3}>
            {i + 1}. {s.title}
          </Text>
          {s.body.map((line) =>
            line.startsWith("- ") ? (
              <View key={line} style={{ flexDirection: "row", gap: 10 }}>
                <Text style={[t.sub, { color: c.gold }]}>•</Text>
                <Text selectable style={[t.sub, { flex: 1 }]}>
                  {line.slice(2)}
                </Text>
              </View>
            ) : (
              <Text key={line} selectable style={t.sub}>
                {line}
              </Text>
            ),
          )}
        </View>
      ))}
    </Screen>
  );
}

/** A link to a document inside a sentence. */
export function LegalLink({
  id,
  label,
  onOpen,
}: {
  id: LegalId;
  label: string;
  onOpen: (id: LegalId) => void;
}) {
  return (
    <Text
      accessibilityRole="link"
      onPress={() => onOpen(id)}
      style={{ color: c.gold, fontFamily: sansW("700"), textDecorationLine: "underline" }}
    >
      {label}
    </Text>
  );
}
