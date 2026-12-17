# Zdjęcia poza bazą danych

Data: 2026-12-17
Status: zakończony

Cel: usunąć przygotowane zapisywanie zdjęć do bazy zgodnie z poleceniem użytkownika. [Specyfikacja pracy w tle](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).

Działania: usunięto niewdrożony model, migrację i kod zapisujący zdjęcia; wycofano zależny od nich niedziałający interfejs zadań w tle. Przywrócono dotychczasowe rozpoznawanie przez żądanie i sprawdzanie rozpoznanych słów. Aktualna baza nie była migrowana ani zmieniana.

Kontrole: build, dwa testy rozpoznawania, regeneracja klienta Prisma i kontrola różnic przeszły. W usuniętej migracji nie zmieniano żadnej bazy.

Ograniczenia: dotychczasowy przepływ wymaga otwartej strony. Praca w tle i rejestr wymagają innego projektu, który nie zapisuje zdjęć do bazy ani nie wymaga stale działającej instancji.
