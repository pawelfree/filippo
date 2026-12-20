# Usunięcie wyjątku weryfikacji

Data: 2026-12-20. Status: ukończono lokalnie.

Cel: zastosować wymóg aktualnej akceptacji również do istniejących przydziałów. [Specyfikacja](../specs/implemented/2026-12-20-weryfikacja-istniejacych-przydzialow.md).

Ustalenia: sprawdzenie bazy w trybie tylko do odczytu wykazało aktualną akceptację wszystkich gotowych przydziałów. Stary przydział z błędem nie ma ćwiczenia.

Działania: wymaganie aktualnej akceptacji obejmuje odczyt istniejącego przydziału i zapis nowej odpowiedzi; powtórzenie zapisanej odpowiedzi pozostaje idempotentne. Poprawa i usunięcie ćwiczenia zwalniają niezaakceptowany przydział, a zaakceptowany przydział nadal chroni aktywne ćwiczenie przed zmianą.

Kontrole: kompilacja, `git diff --check`, 31/31 testów przydziałów i weryfikacji oraz osobno 6/6 testów weryfikacji po ostatniej zmianie. Wynik: zmiana lokalna; nie wdrażano jej na produkcję ani nie zmieniano danych produkcyjnych.
