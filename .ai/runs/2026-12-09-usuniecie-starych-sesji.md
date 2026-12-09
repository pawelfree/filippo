# Usunięcie obsługi dawnych sesji

Data: 2026-12-09
Status: zakończono

Cel: usunąć zbędne ścieżki zgodności z dawnymi sesjami, zgodnie z informacją użytkownika, że takich sesji nie ma.
Specyfikacja: [FSRS bez utrwaleń sesji](../specs/implemented/2026-12-09-fsrs-bez-utrwalen-sesji.md).

Działania: usunięto odtwarzanie przydziałów z dawnego formatu, pomijanie historycznych powtórzonych pozycji i nieużywany stan feedbacku w przeglądarce. Zachowano techniczne rekordy bieżących przydziałów, potrzebne do generowania, wznowienia i idempotentnego zapisu odpowiedzi. Dane w bazie nie były modyfikowane.

Kontrole: `npm run build`, `npm test` 94/94 na osobnej bazie, `git diff --check`. Nie uruchamiano ani nie zatrzymywano serwera użytkownika.

Wynik: usunięto ścieżki zgodności z dawnymi sesjami; techniczne nazwy `ClozeSession` i endpointy sesji nadal istnieją.
