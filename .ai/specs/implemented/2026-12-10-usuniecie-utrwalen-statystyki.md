# Usunięcie kategorii utrwaleń

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — usunięto kategorię i obliczenia utrwaleń z bieżącej aplikacji.

## Problem i zachowanie
Statystyki i symulacja pokazują nieużywaną kategorię dawnych utrwaleń. Usunąć ją z opisów, wykresów, tabel, liczników i obliczeń oraz nieużywanych kontraktów aplikacji. Oceny i harmonogram FSRS mają nadal działać. Istniejącej historii w bazie nie usuwać.

## Kryteria akceptacji
- [x] Historia i symulacja nie pokazują ani nie liczą utrwaleń.
- [x] Kolejka, ekrany nauki i ich kontrakty nie mają licznika utrwaleń.
- [x] Liczby ocen i działanie FSRS pozostają poprawne; stare rekordy nie są usuwane.
- [x] Testy i kompilacja przechodzą.

## Otwarte pytania
Brak.
