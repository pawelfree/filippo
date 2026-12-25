# Ostrzeżenie przed zatwierdzeniem błędnej odpowiedzi

Status: implemented
Implemented: 2026-12-25 — wdrożono i sprawdzono ostrzeżenie dla każdego niepustego błędnego wpisu.
Created: 2026-12-25

## Problem
Pierwsze zatwierdzenie błędnej odpowiedzi zachowuje się różnie zależnie od jej długości: pełnej długości wpis natychmiast przechodzi do przepisywania.

## Zamierzone zachowanie i zakres
Pierwsze zatwierdzenie każdej niepustej błędnej lub niepełnej odpowiedzi oznacza cały wpis i pozostawia go do edycji. Drugie zatwierdzenie bez zmiany przechodzi do przepisywania; edycja ponawia ostrzeżenie, jeśli odpowiedź nadal jest błędna. Pusty wpis nadal przechodzi od razu do przepisywania. Poprawne odpowiedzi i dotychczasowe naliczanie pomyłek zachowują swoje działanie. Komunikat i opis dostępności powinny odpowiadać rodzajowi błędu także po odświeżeniu.

## Kryteria akceptacji
- [x] Błędne wpisy krótsze, równej długości i dłuższe od odpowiedzi pozostają po pierwszym zatwierdzeniu do edycji; po drugim bez edycji przechodzą do przepisywania.
- [x] Zmiana tekstu resetuje ostrzeżenie; poprawny wpis i pusta odpowiedź zachowują istniejący przepływ.
- [x] Obsłużone są wiele pól, odświeżenie, licznik pomyłek i zapis pierwotnej odpowiedzi po przepisaniu.
- [x] Testy ekranu przechodzą.

## Otwarte pytania
Brak.
