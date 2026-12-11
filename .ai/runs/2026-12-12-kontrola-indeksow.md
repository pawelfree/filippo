# Kontrola indeksów nauki

- Data: 2026-12-12
- Status: zakończono
- Cel: sprawdzić indeksy i plany odczytu dla kolejki, odpowiedzi i liczników.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Kontrole: odczytano indeksy działającej bazy Neon i wykonano cztery reprezentatywne, wyłącznie odczytowe `EXPLAIN (ANALYZE, BUFFERS)`. Indeksy terminów FSRS, gotowości ćwiczeń i historii według znaczenia istnieją. Plany użyły indeksów FSRS i historii; przy 101 znaczeniach część tabel była skanowana sekwencyjnie.
- Wyniki: czas wykonania po stronie PostgreSQL: wybór należnej powtórki 0,048 ms, wybór nowego znaczenia 0,119 ms, sprawdzenie prób ćwiczenia 0,093 ms, ostatnia próba znaczenia 0,054 ms. To uproszczone reprezentatywne zapytania, nie pełne plany wszystkich operacji aplikacji ani pomiar sieci.
- Obserwacje: `ClozeAttempt.exerciseId`, `LexicalSense(createdAt,id)` oraz sam `FsrsState.lexicalSenseId` nie mają dedykowanego indeksu odpowiadającego niektórym warunkom. Przy obecnych danych nie potwierdzono kosztu, który uzasadniałby migrację indeksów.
- Wynik: podstawowe indeksy istnieją; zmierzone operacje bazy nie wyjaśniają opóźnień rzędu sekund. Nie zmieniano bazy ani kodu; skrypt tymczasowy usunięto.
