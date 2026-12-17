# Przegląd administracji

Status: active  
Data: 2026-12-17

## Problem
Zadania znaczeń, ćwiczeń i zdjęć mają odrębne historie, a użytkownik musi przeglądać każdą z nich, aby ocenić, co trwa i co zakończyło się błędem. Pozostałe działania administracyjne są wymieszane z historiami.

## Zamierzone zachowanie i zakres
Na początku strony administracji pokazać czytelny przegląd stanów z podziałem na znaczenia, ćwiczenia, zdjęcia oraz automatyczną weryfikację. Wykorzystać istniejące odczyty, informować o błędzie odczytu zamiast podawać zero i zaznaczyć, że liczby dotyczą dostępnej historii. Umożliwić przejście do właściwej sekcji. Poniżej utrzymać odrębne historie i wszystkie filtry, szczegóły, ponowienia, odświeżanie, weryfikacje, ustawienia FSRS oraz działania resetujące. Wyjaśnić, że weryfikacja działa po zamknięciu strony. Nie zmieniać API, działania procesów ani zasad przechowywania danych. Użyć design systemu GOV.UK i wspólnego motywu ciemnego.

## Kryteria akceptacji
- [x] Riepilogo pokazuje osobno stan aktywnych i nieudanych lub częściowych zadań dla każdego typu, bez doliczania niedostępnych danych jako zera; zakres historii jest jawny.
- [x] Każda sekcja pozostaje osobna, wszystkie dotychczasowe funkcje działają, a informacje o weryfikacji odpowiadają rzeczywistemu procesowi.
- [ ] Ekran jest czytelny na urządzeniach mobilnych, klawiaturą oraz w jasnym i ciemnym motywie; zachowuje stan, fokus i otwarte dialogi podczas odświeżania.
- [x] Testy przeglądu, błędów odczytu, pozostałych funkcji i kompilacja przechodzą; ograniczenia kontroli wizualnej odnotowane.

## Pytania otwarte
Brak. Licznik błędów historycznych nie oznacza, że każdy błąd nadal wymaga działania.

## Postęp — 2026-12-17

Dodano niezależny przegląd stanów z istniejących odczytów, zachowano historie i wszystkie poprzednie elementy oraz skorygowano opis weryfikacji. Przeszły kompilacja i 32 testy. Sprawdzono zachowanie odczytu, błędów i ponowień, GOV.UK oraz deklarację jasnego i ciemnego schematu. Wizualna kontrola telefonu i komputera pozostaje otwarta: host przeglądarki jest niedostępny.

Dodatkowo pełna suita projektu przeszła: 235 testów, 0 błędów, w tym testy na odizolowanej bazie Neon. Kontrola wizualna pozostaje otwarta.
