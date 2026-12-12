# Panel zadań generowania znaczeń

Status: active
Created: 2026-12-12

## Problem
Długie listy słów zajmują dużo miejsca w tabeli historii generowania znaczeń, a liczba pokazywanych zleceń nie jest ograniczona jak w panelu ćwiczeń.

## Zamierzone zachowanie
Panel pokazuje maksymalnie 20 najnowszych zleceń, z licznikami i filtrami dla tego zestawu. W pierwszej kolumnie jest identyfikator zadania; dłuższy niż 10 znaków jest skrócony do pierwszych 10 i trzech kropek, a po najechaniu pokazuje się pełna wartość. Kliknięcie otwiera okno z pełną listą słów i wyrażeń z tego zadania; można je zamknąć klawiaturą i przyciskiem. Automatyczne odświeżanie nie zamyka okna i zachowuje filtry. Akcja ponawiania zachowuje istniejące zasady.

## Zakres i kryteria
- [x] Opis pierwszej kolumny odpowiada identyfikatorowi; skracanie, pełny tytuł i okno działają dla właściwego zadania.
- [x] Najnowsze 20 zleceń ogranicza panel i liczniki; filtry oraz ponowienia nadal działają.
- [x] Testy sprawdzają obsługę okna, przywracanie fokusu i odświeżanie bez przerwania otwartego okna.
- [x] Testy ekranu, kompilacja i kontrola design systemu przechodzą.
- [ ] Wizualna weryfikacja w przeglądarce przy szerokim i wąskim ekranie: host przeglądarki jest niedostępny.

## Pytania
Brak.
