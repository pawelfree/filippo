# Przedwczesny komunikat zakończenia nauki

- Data: 2026-12-21
- Status: zakończony
- Cel: usunąć komunikat końca między ćwiczeniami i zachować go po wyczerpaniu wybranego trybu.
- Specyfikacja: [tryb sesji](../specs/implemented/2026-12-21-tryb-sesji-cwiczen.md).
- Reprodukcja: `node scripts/run-tests.cjs tests/cloze-screen.test.ts` po dodaniu obserwatora zmian interfejsu — dwa niepowodzenia, dla nowych i powtórek: pojawia się „zakończona”, potem „Ćwiczenie”.
- Przyczyna: po zapisie renderowano zakończony pojedynczy przydział przed sprawdzeniem dostępności następnego ćwiczenia; analogicznie podczas wznowienia.
- Zmiana: na czas sprawdzania kolejki pokazywany jest stan przygotowania; komunikat zakończenia pojawia się po stwierdzeniu braku zadań wybranego trybu.
- Kontrole: `npm run build:browser`; `node scripts/run-tests.cjs tests/cloze-screen.test.ts` — 46/46, w tym obserwacja przejściowych stanów DOM dla obu trybów, wyczerpania i wznowienia.
- Wynik: koniec pojedynczego przydziału nie jest przedstawiany jako koniec całej nauki.
