# Przydział jednego ćwiczenia zamiast sesji

Status: implemented
Implemented: 2026-12-09 — pojedynczy przydział i oddzielne zlecenie, migracja wykonana po zatrzymaniu aplikacji; testy 94/94.
Created: 2026-12-09

## Problem
Techniczny model sesji nadal przechowuje listy znaczeń, kursor i postęp generowania mimo przejścia aplikacji na naukę jednego ćwiczenia według FSRS.

## Zachowanie i zakres
Zastąpić model sesji trwałym przydziałem jednego ćwiczenia oraz niezależnym zleceniem generowania, z API i interfejsem używającymi tych pojęć. Zachować historię prób i ocen, możliwość wznowienia, idempotencję, niepowtarzanie obserwacji gramatycznej oraz dotychczasowe zasady wyboru ćwiczenia. Żadne stare sesje nie wymagają dalszej obsługi. Migracja bazy ma zachować historię, a dane lokalne użytkownika nie mogą być usuwane.

## Kryteria
- [x] Brak modelu, API i logiki sesji nauki; jeden przydział oznacza jedno znaczenie i najwyżej jedno ćwiczenie.
- [x] Generowanie ma osobny trwały stan i historię zleceń.
- [x] Każda ocena zapisuje FSRS, a profil jest aktualizowany co najwyżej raz na ćwiczenie dziennie.
- [x] Wznowienie, ponawianie i równoległe żądania nie tracą ani nie dublują danych.
- [x] Migracja zachowuje historię nauki i generowania; sprawdzona na niezależnej bazie.
- [x] Build i istotne testy API, danych oraz interfejsu przechodzą.

## Otwarte pytania
Brak blokujących; zmianę wykonujemy lokalnie, bez uruchamiania serwera użytkownika.
