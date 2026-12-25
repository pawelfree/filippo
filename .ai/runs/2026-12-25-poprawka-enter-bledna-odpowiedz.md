# Ostrzeżenie o błędnej odpowiedzi

- Data: 2026-12-25
- Status: zakończony lokalnie
- Cel: ujednolicić pierwsze zatwierdzenie błędnej odpowiedzi niezależnie od długości.
- Specyfikacja: [ostrzeżenie](../specs/implemented/2026-12-25-ostrzezenie-blednej-odpowiedzi.md).
- Działania: dodano ostrzeżenie dla niepustego błędnego wpisu dowolnej długości, zachowano licznik dla niepełnych wpisów; komunikat odtwarza się także po wznowieniu. Zaktualizowano dotychczasowe testy przepływu.
- Kontrole: test regresyjny przed zmianą nie przeszedł dla `casx`; po zmianie kompilacja `npm run build:browser` oraz `node --import tsx --test tests/cloze-screen.test.ts` (51/51) przeszły. Testy obejmują krótsze, pełne i dłuższe wpisy, edycję, wznowienie, wiele pól, pustą odpowiedź i zapis pierwotnej odpowiedzi po przepisaniu. `git diff --check` bez błędów.
- Decyzja: drugi Enter bez zmiany nadal rozpoczyna przepisywanie; poprawa wpisu przywraca normalne zachowanie.
- Nierozstrzygnięte: brak. Zmiana lokalna, bez wdrożenia.
