# Częściowe wyniki generowania ćwiczeń

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — zakończone paczki z błędami są rozróżniane od przerwanych.

## Problem i zachowanie
Zakończona paczka z pojedynczym odrzuconym ćwiczeniem jest błędnie oznaczana jako przerwana; informacja błędnie sugeruje brak ćwiczeń dla całego znaczenia. Paczka z otrzymanym wynikiem i niepowodzeniami ma stan „Zakończone z błędami”; wyświetlany opis rozróżnia nieudane ćwiczenia oraz znaczenia, dla których nie zapisano żadnego poprawnego ćwiczenia. Błąd połączenia, przerwanie lub błąd danych bez ukończonego wyniku pozostaje niepowodzeniem. Istniejące takie paczki są prawidłowo rozpoznawane bez zmiany bazy ani zgadywania na podstawie obecnych ćwiczeń.

## Kryteria akceptacji
- [x] Nowe i wcześniej zapisane częściowe wyniki są osobno widoczne i filtrowane, a prawdziwe błędy zachowują swój stan.
- [x] Informacja pokazuje liczbę nieudanych pozycji i zgłasza brak poprawnych ćwiczeń tylko tam, gdzie to wynika z zapisanego wyniku.
- [x] Poprawne ćwiczenia nadal są zapisywane; zasada generowania tylko dla znaczeń bez ćwiczeń pozostaje bez zmian.
- [x] Testy i kompilacja przechodzą; istniejąca historia nie jest usuwana.

## Otwarte pytania
Brak.
