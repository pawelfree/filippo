# Rozdzielenie kontynuacji i opcji nauki

Date: 2026-12-09
Status: complete

## Cel

Naprawić działanie „Opcji nauki” wskazane przez użytkownika, zgodnie ze [specyfikacją ekranu](../specs/2026-12-09-ekran-dzisiaj-nawigacja.md) i z zachowaniem [zasad sesji](../specs/2026-12-09-wznowienie-i-moduly.md).

## Ustalenia i następny krok

- Ekran główny prowadzi do tego samego widoku cloze, który automatycznie wznawia zapisany identyfikator sesji. Opcje powinny pokazywać wybór powtórek i liczby nowych znaczeń bez zapisu, utraty sesji lub szkicu.
- Testy przed poprawką odtworzyły jednakowe zachowanie obu akcji. „Opcje nauki” otwierają teraz formularz wyboru; zachowane są poprzednia sesja, szkic i oczekująca odpowiedź.
- Weryfikacja: `npm test` — 62 testy przeszły, w tym start nowej sesji, ochrona szkicu i blokada podczas generowania lub oczekującego zapisu. Nie uruchomiono trwałego serwera.
