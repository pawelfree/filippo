# Dostępność ćwiczeń po weryfikacji

Data: 2026-12-20. Status: ukończono lokalnie.

Cel: udostępnić ćwiczenia do nauki dopiero po weryfikacji. [Specyfikacja](../specs/implemented/2026-12-20-dostepnosc-po-weryfikacji.md).

Ustalenia: wybór korzysta z osobnych zapytań SQL, a generowanie potrafi bezpośrednio uzupełnić istniejący przydział. Ocena zawiera skrót obejmujący treść ćwiczenia i znaczenie; należy zapobiec także udostępnieniu nieaktualnej oceny. Weryfikacja czeka na zakończenie kolejek generowania.

Wybór i liczniki uwzględniają tylko ćwiczenia z aktualną oceną `ok` lub `manual`; generowanie nie podłącza oczekujących ćwiczeń do przydziału. Rozpoczęty przydział pozostaje możliwy do dokończenia. Weryfikacja rozpoznaje także nieaktualny skrót treści. Poprawiono dane testowe i dodano regresję dla zmiany treści i znaczenia oraz przydziału po generowaniu.

Kontrole: kompilacja, `git diff --check`, pełny zestaw 253/253 testów, w tym testy integracyjne na izolowanej bazie testowej. Wynik: zmiana lokalna; nie wdrażano jej na produkcję ani nie zmieniano danych produkcyjnych.
