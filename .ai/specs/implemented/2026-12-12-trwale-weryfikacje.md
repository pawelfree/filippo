# Trwałe weryfikacje i poprawianie ćwiczeń

Status: implemented
Created: 2026-12-12
Completed: 2026-12-12 — wdrożono i przetestowano lokalnie.

## Problem
Weryfikacja jakości nie zachowuje wyników, nie pozwala jej zatrzymać ani rozstrzygać uwag.

## Zamierzone zachowanie
Weryfikację można zatrzymać po zakończeniu bieżącej partii. Wyniki są trwałe, a pozytywnie oceniona lub ręcznie zaakceptowana treść nie jest ponownie oceniana do czasu jej zmiany. Uwagi są dostępne w tabeli z akcjami akceptacji, poprawy AI oraz usunięcia konkretnego ćwiczenia. Poprawa AI obejmuje maksymalnie trzy próby, każda jest ponownie weryfikowana; bez pozytywnego wyniku uwaga pozostaje do decyzji. Poprzednia i nowa treść są dostępne do porównania. Usunięcie zachowuje słowo, znaczenie i historię nauki.

## Zakres i kryteria
- [x] Postęp weryfikacji i wyniki są trwałe, zatrzymanie nie przerywa bieżącej partii, a wznowienie pomija zaakceptowaną niezmienioną treść.
- [x] Tabela przedstawia uwagi i umożliwia decyzje; rezultat zaakceptowany ręcznie jest odróżniony od AI. Nie można ręcznie zaakceptować strukturalnie niepoprawnego ćwiczenia, którego aplikacja nie potrafi użyć: można je poprawić lub usunąć.
- [x] Poprawa próbuje nie więcej niż trzy razy, sprawdza poprawioną treść i zachowuje wersję poprzednią; nie nadpisuje nowszej edycji.
- [x] Usuwane jest jedynie wybrane ćwiczenie, a historia i inne ćwiczenia pozostają zachowane; aktywna nauka nie jest uszkadzana.
- [x] Migracja, testy, kompilacja i interfejs zostały sprawdzone. Automatyczne testy DOM zweryfikowały interakcje; wizualny podgląd przeglądarki nie był dostępny.

## Otwarte pytania
Brak.
