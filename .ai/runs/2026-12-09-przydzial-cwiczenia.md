# Zastąpienie sesji przydziałem ćwiczenia

Data: 2026-12-09
Status: zakończono

Cel: zastąpić techniczny model sesji pojedynczym przydziałem i osobnym zleceniem generowania bez utraty historii.
Specyfikacja: [przydział ćwiczenia](../specs/implemented/2026-12-09-przydzial-cwiczenia.md).

Działania: dodano model pojedynczego przydziału i niezależną kolejkę generowania, nowy kontrakt API, interfejs i zabezpieczenia przed podwójnym zapisem. Usunięto model i endpointy sesji. Zlecenia ponownie sprawdzają, czy ćwiczenie nie zostało już przygotowane. Migracja przenosi historyczne odpowiedzi i historię zleceń; użytkownik potwierdził brak starych aktywnych sesji.

Kontrole: build, testy 94/94, integracyjne testy migracji, równoległych ocen, ponawiania, resetu podczas generowania i przywracania workera. Sprawdzono migrację Prisma i zgodność schematu na osobnej bazie. Po poleceniu użytkownika zatrzymano aplikację, wykonano kopię SQLite w /private/tmp/filippo-przed-przydzialem-20261209.sqlite, a następnie migrację: przed i po 39 znaczeń, 0 ocen FSRS, 0 obserwacji i 0 odpowiedzi; integralność oraz klucze obce poprawne. Port 3000 pozostawiono wolny. Rzeczywistego wywołania OpenAI ani testu wizualnego nie wykonywano.

Wynik: aplikacja gotowa do uruchomienia przez użytkownika, przydziały i generowanie są oddzielne.
