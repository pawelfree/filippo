# Uzupełnianie ćwiczeń i kontrola celów gramatycznych

Status: archived
Archived: 2026-12-10 — użytkownik wycofał automatyczne uzupełnianie niepełnych zestawów; obowiązuje wyszukiwanie znaczeń bez ćwiczeń. Walidacja celów i zmiany instrukcji pozostają.
Implemented: 2026-12-10 — uzupełnianie braków i walidacja celów; potwierdzono testami lokalnymi.
Created: 2026-12-10

## Problem
Częściowe wyniki pozostawiają mniej niż cztery ćwiczenia, których worker nie uzupełnia. Generator zbyt często odrzuca poprawne powtórzenia celu; błędne identyfikatory szczegółów gramatycznych nie są sprawdzane.

## Zachowanie i zakres
Dopuszczać powtórzenie celu gramatycznego w różnych naturalnych ćwiczeniach danego znaczenia. Sprawdzać zgodność niepustych aspektów i przypadków z wariantem taksonomii. Odrzucać niepoprawne ćwiczenie bez tracenia pozostałych poprawnych ćwiczeń paczki. Automatycznie uzupełniać znaczenia mające mniej niż cztery zapisane ćwiczenia, zachowując istniejące ćwiczenia i historię nauki. Ponawiać niezaspokojone miejsca w kolejnych cyklach, bez wielokrotnej próby w tym samym cyklu. Zmiana rozszerza [generowanie w tle](implemented/2026-12-09-generowanie-cwiczen-w-tle.md).

## Kryteria akceptacji
- [x] Zapisane poprawne ćwiczenia pozostają bez zmian, brakujące pozycje są uzupełniane bez kolizji lub duplikacji przy konkurencyjnym zapisie.
- [x] Warianty aspektów i przypadków są sprawdzane względem właściwego wariantu; brak tych opcjonalnych oznaczeń pozostaje dopuszczalny.
- [x] Błędne pojedyncze ćwiczenie nie odrzuca innych prawidłowych wyników.
- [x] Reguły dopuszczają wielokrotny cel, gdy inne naturalne ćwiczenia pomagają w nauce.
- [x] Testy potwierdzają częściowe wyniki, ponowienie, konkurencyjny zapis i walidację, bez zapisu do bazy użytkownika.

## Otwarte pytania
Brak.
