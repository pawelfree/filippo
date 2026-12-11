# Usunięcie lokalnej bazy

- Data: 2026-12-11
- Status: zakończono
- Cel: usunąć lokalne przechowywanie danych i konfigurację SQLite po migracji do Neon.
- Specyfikacja: [usunięcie lokalnej bazy](../specs/implemented/2026-12-11-usuniecie-lokalnej-bazy.md).
- Działania: usunięto lokalną bazę użytkownika, migawki migracji, skrypt jednorazowego kopiowania i wolumen Dockera. PostgreSQL jest jedyną bazą aplikacji; schemat SQLite i migracje pozostały jako izolowane, tymczasowe dane testów historycznych.
- Kontrole: `npm run build` pomyślnie; 157 testów przeszło; przebudowany kontener działa, API znaczeń, FSRS i Dzisiaj zwraca HTTP 200; Neon zawiera 101 znaczeń.
- Decyzje: testowy klient SQLite jest dostępny wyłącznie przy `NODE_ENV=test`; obraz produkcyjny go nie zawiera. Dane produkcyjne Neon nie były usuwane.
- Wynik: aplikacja nie przechowuje bazy użytkownika lokalnie.
