# Weryfikacje ćwiczeń w administracji

Status: implemented
Created: 2026-12-12
Completed: 2026-12-12 — kryteria spełnione, testy i lokalne wdrożenie wykonane.

## Problem
Brakuje dostępnej w administracji kontroli brakujących ćwiczeń i ich poprawności.

## Zamierzone zachowanie
Sekcja „Weryfikacje” udostępnia osobne akcje sprawdzania dostępności ćwiczeń oraz ich poprawności. Kontrola dostępności podaje liczbę i nazwy jednostek oraz rozróżnia ich znaczenia, dla których nie ma żadnego poprawnego ćwiczenia. Wyniki są czytelne i nie zmieniają zapisanych ćwiczeń, postępu ani historii.

## Zakres i kryteria
- [x] Sekcja administracji udostępnia dwa osobne przyciski i pokazuje przebieg, wynik oraz błąd.
- [x] Kontrola dostępności zlicza i wskazuje jednostki i ich znaczenia bez poprawnych ćwiczeń; rozróżnia brak ćwiczeń od ich niepoprawności.
- [x] Kontrola poprawności przedstawia wynik i zakres sprawdzenia; nie zmienia danych bez wyraźnego polecenia.
- [x] Testy i kompilacja przechodzą; interfejs korzysta z istniejącego systemu projektu.

## Otwarte pytania
- Przy braku odpowiedzi na pytanie o zakres, zgodnie z wcześniejszą rozmową wdrożono kontrolę automatyczną oraz ocenę naturalności i tłumaczenia przez AI uruchamianą wyłącznie przyciskiem. Wynik nie jest zapisywany i wymaga otwartej strony.
