# Reset rotacji ćwiczeń po Again

Status: implemented
Created: 2027-01-01
Implemented: 2027-01-01 — regułę wdrożono i sprawdzono testami wyboru oraz dostępności.

## Problem
Obecna rotacja zalicza dni na podstawie poprawności odpowiedzi i nie zeruje postępu po ocenie Again.

## Zamierzone zachowanie i zakres
To samo ćwiczenie pozostaje aktywne do uzyskania trzech różnych dni z oceną Hard, Good lub Easy po ostatnim Again. Każde Again zeruje wcześniejszy postęp bieżącego ćwiczenia; pozytywna ocena po Again może zaliczyć ten sam dzień. Po trzecim zaliczonym dniu dotychczasowe ćwiczenie pozostaje aktywne do końca dnia; kolejne dostępne ćwiczenie wybierane jest przy późniejszej powtórce. Istniejąca historia oraz początek cyklu użycia są zachowane. Dostępność i wybór korzystają z tej samej reguły.

## Kryteria akceptacji
- [x] Trzy różne dni z ustalonymi pozytywnymi ocenami pozwalają przejść do następnego ćwiczenia w kolejnym dniu.
- [x] Każde Again zeruje wcześniejszy postęp, również po wcześniejszej pozytywnej ocenie tego samego dnia.
- [x] Reset użycia rozpoczyna nowy cykl bez usuwania historii.
- [x] Testy obejmują zmianę kontekstu i dostępność, wiele prób dziennie oraz granice cyklu.

## Otwarte pytania
- Brak. Użytkownik potwierdził oceny Hard, Good i Easy.

## Powiązane
- [Poprzednia reguła](2026-12-12-trwale-konteksty-cloze.md)
- [Dziennik](../../runs/2027-01-01-reset-rotacji-cwiczen.md)
