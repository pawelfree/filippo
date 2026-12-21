# Usunięcie podpowiedzi w ćwiczeniu

- Data: 2026-12-21
- Status: zakończony z ograniczeniem weryfikacji wizualnej
- Cel: usunąć komunikaty „Wpisz osobno każde brakujące słowo” i „Wybierz ocenę lub naciśnij Enter” oraz zwolnić ich miejsce.
- Powiązana specyfikacja: [tryb sesji](../specs/implemented/2026-12-21-tryb-sesji-cwiczen.md).
- Zmiana: usunięto oba komunikaty, a pusty element statusu nie zajmuje miejsca. Ostrzeżenie o niepełnej odpowiedzi oraz instrukcja po błędnej odpowiedzi nadal się pojawiają; wybór oceny i Enter działają jak poprzednio.
- Kontrole: `npm run build:browser` — sukces, wraz z design systemem; `node scripts/run-tests.cjs tests/cloze-screen.test.ts tests/govuk-assets.test.ts` — 51/51. Weryfikacja wizualna w przeglądarce niedostępna z powodu błędu hosta przeglądarki.
- Wynik: wskazane teksty i puste miejsce po nich zostały usunięte z widoku ćwiczenia.
