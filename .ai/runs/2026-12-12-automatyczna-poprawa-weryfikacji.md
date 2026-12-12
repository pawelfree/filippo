# Automatyczna poprawa weryfikacji

Data: 2026-12-12  
Status: zakończono

Cel: automatyczne próby poprawy przed decyzją użytkownika. Specyfikacja: [automatyczna poprawa](../specs/implemented/2026-12-12-automatyczna-poprawa-weryfikacji.md). Dotychczasowy przebieg: [trwałe weryfikacje](../specs/implemented/2026-12-12-trwale-weryfikacje.md).

Weryfikacja wykonuje próby dla zapisanych i nowych uwag, również błędów struktury, do sukcesu albo trzech prób. Decyzja pojawia się po wyczerpaniu prób; błędna struktura uniemożliwia akceptację. Zatrzymanie działa po bieżącym kroku, a wznowienie korzysta z zapisanych wyników. Błąd techniczny zatrzymuje przebieg i jest wyświetlany. Praca wymaga otwartej strony. Istniejące zabezpieczenia i niezwiązane zmiany zachowano.

Kontrole: `npm run build`, `npm run build:browser`, siedem testów weryfikacji (w tym baza testowa), sześć testów ekranu i GOV.UK oraz `git diff --check` poprawne. Host przeglądarki niedostępny, więc nie sprawdzono wizualnie rzeczywistego widoku. Testy AI używały kontrolowanych odpowiedzi.
