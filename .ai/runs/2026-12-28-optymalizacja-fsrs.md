# Optymalizacja FSRS

Data: 2026-12-28
Status: zakończony

Cel: dodać do ustawień analizę i jawne zastosowanie wag FSRS oraz odpowiedzieć na pytanie o czyszczenie statystyk.
Specyfikacja: [optymalizacja FSRS](../specs/implemented/2026-12-28-optymalizacja-fsrs.md).

Działania: dodano przypięty optymalizator FSRS-7, analizę i porównanie na późniejszych ocenach oraz jawne zastosowanie propozycji z kontrolą rewizji. Zachowano pozostałe ustawienia i istniejące terminy. Odpowiedziano na pytanie o parametr resetu; jego opisu w panelu nie zmieniano.

Sprawdzenia: build aplikacji i design-systemu, testy przeglądarkowe w JSDOM, testy GOV.UK i integracyjne na odizolowanej bazie testowej — 8 testów przeszło. Odczytowa analiza rzeczywistej historii wyliczyła 34 wagi i metryki na 573 ocenach kontrolnych, bez zastosowania wag. Porównano też stan początkowy modelu z implementacją biblioteki. Wizualny podgląd w przeglądarce był niedostępny z powodu błędu hosta przeglądarki; zachowanie interfejsu sprawdzono testami JSDOM.

Decyzje i ograniczenia: porównanie opiera się na 80% wcześniejszych i 20% późniejszych przykładów; krótka historia ogranicza ocenę długich odstępów. Proponowane wagi dopasowano tylko na części treningowej. Zastosowanie wymaga działania użytkownika. Nie uruchomiono pełnego zestawu testów.

Wynik: funkcjonalność gotowa w kodzie; konfiguracja użytkownika nie została zmieniona.
