# Naprawa testu raportu zdjęć

Data: 2026-12-23
Status: zakończony

## Cel
Usunąć błąd testu CI po zmianie [raportów](../specs/implemented/2026-12-23-raporty-na-zadanie.md).

## Działania
Odtworzono błąd testem `tests/photo-recognition.test.ts`: lista zdjęć jest pusta, bo test nie otwiera panelu i używa starego formatu API. Zaktualizowano test, by otwierał panel, sprawdzał brak przedwczesnego odczytu i pobierał szczegóły po kliknięciu.

## Kontrole i dalsze kroki
Poprawiony test przechodzi samodzielnie. Pełny zestaw `npm test` przeszedł na odizolowanej bazie Neon: 280 testów, 0 błędów. Nie wykonano commitu ani pusha.
