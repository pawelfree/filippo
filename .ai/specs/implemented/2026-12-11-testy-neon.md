# Testy z PostgreSQL w Neon

- Status: implemented
- Utworzono: 2026-12-11

## Problem
Testy bazodanowe używają SQLite, podczas gdy aplikacja działa z PostgreSQL w Neon.

## Oczekiwane działanie
Testy korzystają wyłącznie z odizolowanej gałęzi Neon, nie dotykają produkcji, zachowują niezależność danych i testują aktualny schemat PostgreSQL.

## Zakres
Konfiguracja gałęzi testowej, izolacja testów, migracja istniejących testów i usunięcie obsługi SQLite w aplikacji oraz testach.

## Kryteria akceptacji
- [x] Testy bazodanowe działają na PostgreSQL w Neon z izolacją i zabezpieczeniem produkcji.
- [x] Dotychczasowe zachowania aplikacji są sprawdzane bez SQLite.
- [x] Build i kompletny zestaw testów przechodzą; dane produkcyjne pozostają niezmienione.

## Otwarte pytania
Brak.

[Dziennik](../../runs/2026-12-11-testy-neon.md).

Zakończono: 2026-12-11. Pełny zestaw i zabezpieczenie gałęzi produkcyjnej zweryfikowano na Neon; testy wycofanych migracji SQLite zastąpiono testami aktualnego schematu PostgreSQL.
