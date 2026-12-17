# Ciemny widok rozkładów pamięci

Data: 2026-12-17
Status: w toku
Cel: poprawić czytelność rozkładów statystyk pamięci na telefonie w ciemnym widoku.
Specyfikacja: [statystyki nauki](../specs/implemented/2026-10-26-fsrs-learning-statistics.md).
Działania: sprawdzenie stylów i wyglądu rozkładów; następnie poprawka oraz weryfikacja.

Wynik: dodano ciemne tło kart, jasny tekst, kontrastowe tory i niebieskie, grubsze paski za pomocą tokenów GOV.UK. Jasny wariant pozostaje bez zmian.
Kontrole: `npm run build:design-system` oraz `node scripts/run-tests.cjs tests/govuk-assets.test.ts` zakończone powodzeniem (test serwera wymagał uprawnień poza sandboxem).
Ograniczenia: wizualna kontrola w przeglądarce niedostępna: host przeglądarki nie odpowiada. Zdjęcie nie pozwala ustalić, czy telefon używa systemowego trybu ciemnego czy wymuszonego przyciemniania przeglądarki.
Status: zakończony, z powyższym ograniczeniem weryfikacji.
