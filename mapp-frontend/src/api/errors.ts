import { statusLabel, type Status } from "../data/catalog";

export type ApiErrorKind = "network" | "timeout" | "http";
export type FieldError = { path: string; message: string };

/** One error type for every API call. message is ready to show to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly errors: FieldError[];
  /** The backend's own message, untranslated (for logs and matching). */
  readonly serverMessage: string;
  constructor(kind: ApiErrorKind, status: number, serverMessage: string, errors: FieldError[] = []) {
    super(translate(kind, status, serverMessage));
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.serverMessage = serverMessage;
    this.errors = errors;
  }
  /** Worth offering a "Pokušaj ponovo" button: the request may succeed if repeated. */
  get retryable() {
    return this.kind !== "http" || this.status >= 500;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
/** A user-facing message for anything a screen catches. */
export const errorMessage = (e: unknown) =>
  isApiError(e) ? e.message : "Nešto nije u redu. Pokušaj ponovo.";

// Backend messages are English, except those from create_order_from_cart, which are
// already in Bosnian ("Korpa je prazna", "Nema dovoljno zaliha za …") and pass through.
const known: Record<string, string> = {
  "Invalid email or password": "Pogrešan email ili lozinka.",
  "Authentication required": "Prijavi se da nastaviš.",
  "Invalid or expired token": "Prijava je istekla. Prijavi se ponovo.",
  "Invalid or expired refresh token": "Prijava je istekla. Prijavi se ponovo.",
  "Invalid authorization header": "Prijava je istekla. Prijavi se ponovo.",
  "Administrator access required": "Za ovu radnju potrebna su administratorska prava.",
  "User profile not found": "Profil korisnika nije pronađen.",
  "An account with this email already exists": "Nalog s ovim emailom već postoji.",
  "Validation failed": "Provjeri unesene podatke.",
  "Resource not found": "Traženi podatak nije pronađen.",
  "Route not found": "Ova funkcija nije dostupna na serveru.",
  "Address not found": "Adresa nije pronađena.",
  "Cart item not found": "Stavka više nije u korpi.",
  "Insufficient stock": "Nema dovoljno zaliha.",
  "Product variant is unavailable": "Ova veličina trenutno nije dostupna.",
  "Only pending or confirmed orders can be cancelled":
    "Narudžbu je moguće otkazati samo dok je nova ili potvrđena.",
  "Order can no longer be cancelled": "Narudžbu više nije moguće otkazati.",
  "Order status changed concurrently": "Status je u međuvremenu promijenjen. Osvježi narudžbu.",
  "Cannot edit a shipped or delivered order": "Poslanu ili dostavljenu narudžbu nije moguće mijenjati.",
  "Invalid coupon": "Kupon ne postoji.",
  "Coupon is invalid or does not meet its requirements":
    "Kupon nije važeći ili narudžba ne ispunjava njegove uslove.",
  "A shipping address or address_id is required": "Unesi adresu za dostavu.",
  "Image must be 5 MB or smaller": "Slika mora biti manja od 5 MB.",
  "Only JPEG, PNG, and WebP images are allowed": "Dozvoljene su samo JPEG, PNG i WebP slike.",
  "Image file is required": "Odaberi sliku.",
  "AI advisor is unavailable": "AI savjetnik je trenutno zauzet. Pokušaj ponovo za koji trenutak.",
  "Audio message is too long": "Glasovna poruka je preduga. Pošalji kraću.",
  "Unsupported audio format": "Ovaj uređaj snima u formatu koji ne podržavamo. Napiši poruku.",
  "A record with these values already exists":
    "Zapis s ovim podacima već postoji (npr. isti SKU, slug ili naziv).",
  "The operation conflicts with related records":
    "Radnja nije moguća jer je zapis povezan s drugim podacima (korpe ili narudžbe).",
  "The submitted data is invalid": "Poslani podaci nisu ispravni.",
  "Internal server error": "Greška na serveru. Pokušaj ponovo.",
};

function translate(kind: ApiErrorKind, status: number, message: string) {
  if (kind === "network") return "Nema veze sa serverom. Provjeri internet i adresu API-ja.";
  if (kind === "timeout") return "Server ne odgovara. Pokušaj ponovo.";
  if (known[message]) return known[message];
  const transition = message.match(/^Cannot transition order from (\w+) to (\w+)$/);
  if (transition) {
    const [, from, to] = transition;
    const name = (s: string) => statusLabel[s as Status] ?? s;
    return `Status nije moguće promijeniti iz „${name(from)}" u „${name(to)}".`;
  }
  if (message && /[čćžšđ]|Korpa|Kupon|Nema |dostup|metoda/i.test(message)) return message;
  if (status === 401) return "Prijavi se da nastaviš.";
  if (status === 403) return "Nemaš dozvolu za ovu radnju.";
  if (status === 404) return "Traženi podatak nije pronađen.";
  if (status === 409) return "Radnja trenutno nije moguća. Osvježi podatke i pokušaj ponovo.";
  if (status >= 500) return "Greška na serveru. Pokušaj ponovo.";
  return "Zahtjev nije uspio. Provjeri podatke i pokušaj ponovo.";
}
