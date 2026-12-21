# Powrót po zakończeniu powtórek

- Data: 2026-12-21
- Status: zakończony
- Cel: po wyczerpaniu powtórek automatycznie wracać na stronę główną bez osobnego ekranu zakończenia.
- Powiązana specyfikacja: [tryb sesji](../specs/implemented/2026-12-21-tryb-sesji-cwiczen.md).
- Zmiana: po sprawdzeniu dostępności i potwierdzeniu braku powtórek aplikacja przechodzi na stronę główną. Dotyczy też wznowienia zakończonego przydziału i sytuacji, gdy powtórka przestała być dostępna. Błąd odczytu pozostaje widoczny; zakończenie nauki nowych znaczeń i ekran celu dziennego zachowują swoje działanie.
- Kontrole: `npm run build:browser` — sukces; `node scripts/run-tests.cjs tests/cloze-screen.test.ts` — 49/49, w tym dalsza powtórka, koniec, wznowienie i błąd dostępności. Środowisko testowe przechwytuje cel nawigacji, bo jsdom nie obsługuje przejścia między stronami.
- Wynik: koniec powtórek nie wymaga kliknięcia powrotu.
