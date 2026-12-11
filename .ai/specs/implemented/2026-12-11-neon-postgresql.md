# Podłączenie Neon PostgreSQL

- Status: implemented
- Utworzono: 2026-12-11

## Problem
Filippo korzysta z lokalnej bazy SQLite, a użytkownik utworzył projekt Neon PostgreSQL do użycia przez aplikację.

## Oczekiwane działanie
Aplikacja może pracować z bazą Neon, zachowując istniejące znaczenia, ćwiczenia i historię nauki. Migracja i weryfikacja nie mogą niszczyć danych źródłowych ani nadpisywać niezweryfikowanej zawartości docelowej bazy.

## Zakres
Konfiguracja projektu Neon, schemat i migracje PostgreSQL, zgodne połączenie Prisma, migracja danych i sprawdzenie pełnego przepływu aplikacji. Wcześniejsze zmiany użytkownika oraz sekrety pozostają zachowane.

## Kryteria akceptacji
- [x] Projekt i gałąź Neon zostały połączone oraz wykonano neon deploy.
- [x] Schemat i migracje PostgreSQL działają na izolowanej gałęzi testowej.
- [x] Dane lokalne można bezpiecznie i kompletnie przenieść oraz zweryfikować.
- [x] Aplikacja działa z Neon i poprawnie zapisuje oraz odczytuje dane.
- [x] Build i odpowiednie testy przechodzą; wynik jest udokumentowany.

## Otwarte kwestie
- Czy istniejące dane na produkcyjnej gałęzi Neon są puste i jaki jest aktualny stan lokalnej bazy? Weryfikować przed migracją.

Powiązany [dziennik](../../runs/2026-12-11-neon-postgresql.md).

Zakończono: 2026-12-11. Migrację i odpowiedź cloze zweryfikowano na izolowanej gałęzi, dane skopiowano do Neon, a aplikację Docker uruchomiono z PostgreSQL.
