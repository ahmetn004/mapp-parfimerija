# Dekantce

Mobilna aplikacija za prodaju originalnih parfema i dekanata (5, 10 i 20 ml i pune bočice). Napravljena je u Expo i React Native, s tamnom temom. Radi na Androidu, iOS-u i u web pregledu.

Svi podaci dolaze s backenda `mapp-backend` (Node/Express + Supabase): katalog, korpa, favoriti, narudžbe, admin panel i AI savjetnik. Aplikacija ne razgovara direktno sa Supabaseom i nema nikakve tajne ključeve. Spisak ruta koje koristi je u [docs/API-MAPA.md](docs/API-MAPA.md).

## Šta treba prije pokretanja

- Node.js 20 ili noviji i npm.
- Pokrenut `mapp-backend` na računaru, po defaultu na portu `3000`. Provjera: `http://localhost:3000/api/health` treba vratiti `{"success":true,...}`.
- Za pravi telefon: aplikacija [Expo Go](https://expo.dev/go), i telefon na istoj Wi-Fi mreži kao računar.

## Instalacija

```bash
npm install
cp .env.example .env
```

U `.env` upiši adresu backenda, bez `/api` na kraju:

| Gdje se aplikacija pokreće | `EXPO_PUBLIC_API_URL` |
|---|---|
| Web pregled i iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` |
| Pravi telefon (Expo Go) | `http://<IP-računara>:3000`, npr. `http://192.168.1.21:3000` |

IP računara na Windowsu: `ipconfig` → „IPv4 Address" za Wi-Fi adapter. Ako telefon ne dobije odgovor, dozvoli port 3000 u Windows firewallu (privatna mreža).

`.env` se ne commituje (u `.gitignore` je). Nakon promjene `.env` pokreni Expo ispočetka s `npx expo start -c`, jer se `EXPO_PUBLIC_` vrijednost ugrađuje u kod pri pokretanju.

## Pokretanje

```bash
npx expo start        # QR kod za Expo Go, plus tasteri: a = Android, i = iOS, w = web
npm run web           # samo web pregled u pregledniku
```

**Na telefonu:** otvori Expo Go i skeniraj QR kod iz terminala (na iPhoneu kamerom). Telefon i računar moraju biti na istoj mreži, a `.env` mora imati IP računara, ne `localhost`.

Sve što aplikacija koristi (SecureStore, galerija, obrada slika) već je u Expo Go, pa za razvoj ne treba poseban build.

## Nalozi

- **Kupac:** registracija u aplikaciji (Profil → Registracija) ili prijava postojećim nalogom.
- **Admin:** prijava na istom mjestu kao i kupac; admin zatim dobija karticu Admin umjesto omiljenih. Admin ne kupuje: nema korpu, omiljene ni narudžbe, a gost i kupac ne vide panel. Admin je nalog čiji `profiles.role` u bazi ima vrijednost `admin`. To odlučuje backend, a ne aplikacija.
- Testni nalozi za ručne provjere stoje u `.env.test` (u `.gitignore`). Ne upisuj ih u kod i ne commituj ih.

Sesija se čuva na telefonu u SecureStoreu, a u web pregledu u `localStorage`. Token se sam obnavlja preko `/api/auth/refresh`.

## Slike parfema

Slike su u Supabase Storage bucketu `product-images` (javni). Najlakše ih je dodati u aplikaciji: Admin → Parfemi → parfem → fotografije → Sačuvaj promjene. Aplikacija sliku prije slanja izreže na okvir kataloga (8:9), smanji je i sačuva kao JPEG. Backend prima JPEG, PNG i WebP do 5 MB.

## Provjere i build

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # eslint
npm run export:web       # web build u dist/
npm run export:android   # Android bundle u dist/
```

## Build za telefon (EAS)

EAS pravi instalacioni fajl u Expoovom cloudu, bez Android Studija i Xcodea. Potreban je besplatan Expo nalog.

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure        # napravi eas.json
```

Za `.apk` koji se instalira direktno na Android telefon, u `eas.json` dodaj profil:

```json
{
  "build": {
    "preview": {
      "environment": "preview",
      "android": { "buildType": "apk" }
    },
    "production": {
      "environment": "production"
    }
  }
}
```

Adresa backenda za build se ne čita iz lokalnog `.env`. Upiši je u EAS okruženje:

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://api.tvoj-domen.com --environment preview --visibility plaintext
npx eas-cli@latest build -p android --profile preview
```

Na kraju builda dobiješ link za preuzimanje `.apk`-a. Za Google Play koristi profil `production` (pravi `.aab`, potreban je Play developer nalog).

**Važno za build:**
- Instalirana aplikacija nije u tvojoj Wi-Fi mreži, pa backend mora biti javno dostupan, po mogućnosti preko **HTTPS**-a.
- Android 9 i noviji po defaultu blokira obični `http://` saobraćaj. U Expo Go to ne smeta, ali u buildu smeta. Ako baš moraš testirati build s `http://` adresom, dodaj `expo-build-properties` (`npx expo install expo-build-properties`) s opcijom `android.usesCleartextTraffic: true` u `app.json`. Za pravu produkciju koristi HTTPS.

## Struktura

```
native.ts              ulaz: učitava fontove i pokreće src/App.tsx
src/App.tsx            navigacija (tabovi + stack), sesija, katalog, narudžbe
src/store.ts           tipovi i kontekst stanja aplikacije
src/shopState.ts       korpa i favoriti (gost: telefon, prijavljen: server)
src/api/               sve veze s backendom (client, endpoints, adapters, types)
src/screens/           shop.tsx, account.tsx, advisor.tsx, admin.tsx, legal.tsx
src/scene/             3D parfem i dekanti na početnoj (expo-gl): oblici i animacija u renderer.ts, fotografija na bočici, staklo i svjetlo u shaders.ts
src/splash.tsx          uvod: slova "Dekantce" koja se pune parfemom
src/screens/chat.tsx   razgovor s AI savjetnikom (tekst i glas), src/voice.ts snima poruku
src/legal.ts           Uslovi korištenja, Politika privatnosti i EULA; podaci o prodavcu su u OWNER
src/catalog.ts         tipovi proizvoda i narudžbi, formatiranje, lokalni savjetnik
src/states.tsx         skeletoni i greška s ponovnim pokušajem
src/photo.ts           rotacija, rezanje i kompresija slika prije slanja
src/motion.tsx, src/ui.tsx, src/theme.ts    animacije, komponente, boje i fontovi
docs/API-MAPA.md       mapa aplikacija ↔ backend rute
```

Navigacija nije Expo Router: ekrani se biraju u `src/App.tsx`.
