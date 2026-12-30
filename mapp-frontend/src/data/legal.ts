// Texts of the legal documents shown in the app. Keep them in step with what the app really
// does: when a new service, permission or kind of data is added, update the privacy policy.

/** Shown in all three documents. Replace the values in brackets before publishing the app. */
export const OWNER = {
  name: "Ahmet Nisic",
  address: "Sjenica, Srbija",
  email: "ahmet.nisic@gmail.com",
};
const UPDATED = "28. 12. 2026.";

export type LegalId = "terms" | "privacy" | "eula";
export type LegalDoc = {
  title: string;
  /** Title for the heading, *accented* words as in RevealText. */
  heading: string;
  intro: string;
  updated: string;
  /** Lines that start with "- " are shown as a list. */
  sections: { title: string; body: string[] }[];
};

const contact = `${OWNER.name}, ${OWNER.address}, email: ${OWNER.email}`;

export const legalDocs: Record<LegalId, LegalDoc> = {
  terms: {
    title: "Uslovi korištenja",
    heading: "Uslovi *korištenja*",
    intro: "Pravila za korištenje aplikacije Dekantce i kupovinu u njoj.",
    updated: UPDATED,
    sections: [
      {
        title: "Ko smo i na šta se uslovi odnose",
        body: [
          `Aplikaciju Dekantce vodi ${contact}.`,
          "Uslovi važe za pregled kataloga, korisnički račun, AI savjetnika i narudžbe. Prihvataš ih kada napraviš račun ili pošalješ narudžbu.",
        ],
      },
      {
        title: "Korisnički račun",
        body: [
          "Katalog možeš gledati bez računa. Za narudžbu ti treba račun.",
          "Račun može napraviti osoba koja ima najmanje 18 godina. Unesi tačne podatke i čuvaj svoju lozinku. Ako posumnjaš da neko drugi koristi tvoj račun, javi nam se.",
        ],
      },
      {
        title: "Proizvodi",
        body: [
          "Prodajemo dekante, odnosno manje količine parfema pretočene iz originalnih bočica, i pune bočice kada su u ponudi. Dekant nije originalno pakovanje proizvođača.",
          "Nazivi i zaštitni znakovi parfema pripadaju njihovim vlasnicima. Koristimo ih samo da označimo koji je parfem u pitanju. Dekantce nije povezan s tim brendovima niti ga oni zastupaju ili odobravaju.",
          "Boja, izgled bočice i doživljaj mirisa mogu se razlikovati od fotografije i opisa.",
        ],
      },
      {
        title: "Cijene, narudžba i plaćanje",
        body: [
          "Cijene su prikazane u eurima. Prije potvrde vidiš cijenu proizvoda, popust i dostavu, a konačan iznos obračunava server pri potvrdi narudžbe.",
          "Plaćaš pouzećem, prilikom preuzimanja. Aplikacija ne traži i ne čuva podatke o platnim karticama.",
          "Narudžbu možemo odbiti ili otkazati ako proizvoda nema na stanju, ako podaci za dostavu nisu tačni ili ako je cijena očigledno pogrešno prikazana. O tome ćemo te obavijestiti.",
        ],
      },
      {
        title: "Dostava i otkazivanje",
        body: [
          "Načini, cijene i okvirni rokovi dostave prikazani su prije potvrde narudžbe. Rokovi su procjena i mogu se produžiti zbog kurirske službe ili okolnosti na koje ne utičemo.",
          "Narudžbu možeš otkazati u aplikaciji dok je nova ili potvrđena. Nakon toga nam se javi na kontakt iz ovih uslova.",
        ],
      },
      {
        title: "Reklamacije i povrat",
        body: [
          `Ako je proizvod oštećen, neispravan ili nije ono što je naručeno, piši na ${OWNER.email}. Navedi broj narudžbe i opiši problem, a fotografija će pomoći da ga brže riješimo.`,
          "Imaš sva prava na odustanak od kupovine, povrat i reklamaciju koja ti daju propisi o zaštiti potrošača u Republici Srbiji. Ovi uslovi ih ne ograničavaju.",
        ],
      },
      {
        title: "AI savjetnik",
        body: [
          "U razgovoru i kvizu odgovara Google Gemini. Kada on nije dostupan, kviz koristi obično bodovanje prema tvojim odgovorima. Preporuke mogu biti netačne i služe samo kao pomoć pri izboru.",
          "AI savjetnik ne daje savjete o alergijama i zdravlju. Ako imaš alergiju ili osjetljivu kožu, prije kupovine provjeri sastav parfema kod proizvođača.",
        ],
      },
      {
        title: "Nedozvoljeno korištenje",
        body: [
          "- lažne narudžbe i korištenje tuđih podataka",
          "- pokušaj pristupa tuđim računima ili admin panelu",
          "- ometanje rada aplikacije ili automatsko slanje velikog broja zahtjeva",
          "Račun koji krši ova pravila možemo ograničiti ili ugasiti.",
        ],
      },
      {
        title: "Odgovornost, izmjene i pravo",
        body: [
          "Trudimo se da aplikacija radi bez prekida i da su podaci tačni, ali to ne možemo garantovati. Ništa u ovim uslovima ne isključuje odgovornost koju po zakonu nije moguće isključiti.",
          "Uslove možemo izmijeniti. Nova verzija se objavljuje u aplikaciji s novim datumom, a za već poslane narudžbe važi verzija iz trenutka narudžbe.",
          "Primjenjuje se pravo Republike Srbije. Sporove ćemo prvo pokušati riješiti dogovorom, a ako ne uspijemo, nadležan je sud određen zakonom.",
        ],
      },
    ],
  },

  privacy: {
    title: "Politika privatnosti",
    heading: "Politika *privatnosti*",
    intro: "Koje podatke prikupljamo, zašto i šta možeš tražiti u vezi s njima.",
    updated: UPDATED,
    sections: [
      {
        title: "Ko obrađuje podatke",
        body: [`Za tvoje podatke odgovara ${contact}.`],
      },
      {
        title: "Koje podatke prikupljamo",
        body: [
          "- Račun: ime i prezime, email, lozinka i telefon ako ga uneseš. Lozinka se čuva samo kao hash, pa je ne možemo pročitati.",
          "- Narudžbe: ime, email, telefon, adresa za dostavu, napomena, naručeni proizvodi, iznos i status.",
          "- Korpa i omiljeni: ako imaš račun, čuvaju se uz njega. Ako nemaš, ostaju samo na tvom uređaju.",
          "- AI savjetnik: poruke koje napišeš ili izgovoriš, a u kvizu odabrane note, prilika, godišnje doba, spol za koji biraš miris i budžet.",
          "- Tehnički podaci: IP adresa i osnovni podaci o zahtjevu, koje server prima pri svakoj vezi s internetom.",
          "Ne koristimo reklame ni alate za praćenje i analitiku. Aplikacija ne traži tvoju lokaciju, kontakte ni kameru. Mikrofon traži tek kada želiš govoriti AI savjetniku, a možeš ga odbiti i pisati. Galeriju koristi samo administrator kada dodaje fotografije proizvoda.",
        ],
      },
      {
        title: "Zašto ih koristimo",
        body: [
          "- da napravimo račun, primimo narudžbu i dostavimo je, jer bez toga ne možemo ispuniti kupovinu",
          "- da odgovorimo na upit ili reklamaciju",
          "- da zaštitimo aplikaciju od zloupotrebe, što je naš legitimni interes",
          "- da ispunimo zakonske obaveze, npr. računovodstvene",
          "- da ti predložimo parfeme kada pokreneš AI savjetnika",
        ],
      },
      {
        title: "AI savjetnik i Google Gemini",
        body: [
          "Kada razgovaraš sa savjetnikom, naš server Googleovoj usluzi Gemini šalje tvoje poruke, glasovni snimak ako si govorio/la i podatke o parfemima iz ponude. Iz kviza šalje odabrane note, priliku, godišnje doba i spol za koji biraš miris. Ne dodaje tvoje ime, email, telefon, adresu ni narudžbe, zato ih nemoj ni sam/a pisati ili izgovarati.",
          "Snimanje počinje tek kada dodirneš mikrofon i traje najviše jednu minutu. Razgovor i snimak ne čuvamo na serveru. Razgovor nestaje kada zatvoriš aplikaciju, a privremena kopija snimka može ostati u kešu telefona dok je sistem ne obriše.",
          "Google poslane podatke može koristiti za razvoj svojih proizvoda, a mogu ih pregledati i ljudi koji za njega rade. Ako to ne želiš, nemoj koristiti AI savjetnika. Katalog i kupovina rade i bez njega.",
        ],
      },
      {
        title: "Kome dajemo podatke",
        body: [
          "- Supabase: baza podataka i prijava korisnika",
          "- Google: samo poruke, snimci i odgovori iz AI savjetnika, kako je gore opisano",
          "- kurirska služba: ime, telefon i adresa, da ti dostavi paket",
          "- nadležni organi: samo kada nas na to obavezuje zakon",
          "Podatke ne prodajemo. Supabase i Google ih mogu obrađivati izvan Srbije.",
        ],
      },
      {
        title: "Koliko dugo ih čuvamo",
        body: [
          "Podatke računa, korpu i omiljene čuvamo dok imaš račun. Podatke o narudžbama čuvamo i nakon toga, onoliko dugo koliko traže računovodstveni propisi i rokovi za reklamacije.",
        ],
      },
      {
        title: "Podaci na tvom uređaju",
        body: [
          "Telefon čuva podatke o prijavi u zaštićenom spremištu sistema. Web verzija ih čuva u lokalnom spremištu preglednika, pa se na tuđem računaru obavezno odjavi. Odjavom se prijava briše s uređaja.",
        ],
      },
      {
        title: "Tvoja prava",
        body: [
          "- da dobiješ kopiju svojih podataka",
          "- da ispraviš netačne podatke",
          "- da tražiš brisanje računa i podataka koje ne moramo čuvati po zakonu",
          "- da prigovoriš obradi ili tražiš njeno ograničenje",
          `Zahtjev pošalji na ${OWNER.email} s adrese kojom si registrovan/a. Brisanje računa trenutno nije moguće direktno u aplikaciji, nego ga radimo na zahtjev.`,
          "Ako misliš da podatke ne obrađujemo zakonito, možeš podnijeti pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti Republike Srbije.",
        ],
      },
      {
        title: "Djeca i izmjene",
        body: [
          "Aplikacija nije namijenjena osobama mlađim od 18 godina i ne prikupljamo svjesno njihove podatke.",
          "Ako promijenimo način obrade, objavit ćemo novu verziju u aplikaciji s novim datumom.",
        ],
      },
    ],
  },

  eula: {
    title: "Licencni ugovor (EULA)",
    heading: "Licencni *ugovor*",
    intro: "EULA: ugovor s krajnjim korisnikom o korištenju samog softvera.",
    updated: UPDATED,
    sections: [
      {
        title: "Strane ugovora",
        body: [
          `Ovaj ugovor sklapaš ti kao korisnik i ${contact}. Prihvataš ga kada napraviš račun. Ako se ne slažeš, nemoj koristiti aplikaciju i ukloni je s uređaja.`,
          "Prodavnica aplikacija ili platforma preko koje je preuzimaš nije strana ovog ugovora i ne odgovara za aplikaciju.",
        ],
      },
      {
        title: "Šta smiješ",
        body: [
          "Dobijaš besplatno, neisključivo i neprenosivo pravo da instaliraš aplikaciju na svoje uređaje i koristiš je za lične potrebe. To pravo možemo opozvati ako prekršiš ovaj ugovor.",
        ],
      },
      {
        title: "Šta ne smiješ",
        body: [
          "- prodavati, iznajmljivati ili dalje distribuirati aplikaciju",
          "- mijenjati je ili rastavljati njen kod, osim koliko to zakon izričito dozvoljava",
          "- zaobilaziti sigurnosne mjere ili neovlašteno pristupati serveru",
          "- koristiti naziv, logo i dizajn Dekantce bez naše saglasnosti",
        ],
      },
      {
        title: "Vlasništvo",
        body: [
          "Aplikacija ti se daje na korištenje, ne prodaje se. Prava na njen kod, dizajn i sadržaj ostaju nama ili onima od kojih smo dobili licencu.",
          "Aplikacija sadrži softver otvorenog koda, za koji važe njegove vlastite licence. Ovaj ugovor ne ograničava prava koja ti one daju.",
        ],
      },
      {
        title: "Internet i usluge drugih",
        body: [
          "Za rad su potrebni internet i naš server. Troškove interneta snosiš ti. Pojedine funkcije zavise od drugih usluga, kao što su Supabase i Google Gemini, i mogu biti nedostupne kada one ne rade.",
        ],
      },
      {
        title: "Ažuriranja, garancija i odgovornost",
        body: [
          "Aplikaciju možemo mijenjati, ažurirati ili prestati nuditi. Daje se u stanju u kakvom jeste, bez garancije da će raditi bez grešaka i prekida.",
          "U mjeri koju dozvoljava zakon, ne odgovaramo za posrednu štetu nastalu korištenjem softvera. Tvoja zakonska prava kao potrošača ostaju ista.",
        ],
      },
      {
        title: "Prestanak i pravo",
        body: [
          "Ugovor možeš prekinuti kad god želiš tako što ukloniš aplikaciju. Ako želiš i brisanje računa, pošalji nam zahtjev.",
          "Kupovinu uređuju Uslovi korištenja, a obradu podataka Politika privatnosti. Primjenjuje se pravo Republike Srbije.",
        ],
      },
    ],
  },
};
