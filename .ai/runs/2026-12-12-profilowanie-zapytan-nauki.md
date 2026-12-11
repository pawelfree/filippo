# Profilowanie zapytań nauki

- Data: 2026-12-12
- Status: zakończono
- Cel: ustalić źródło opóźnienia przejścia między ćwiczeniami na Neon.
- Powiązane: [wstępny pomiar](2026-12-12-diagnoza-czasu-nauki.md), [specyfikacja Neon](../specs/implemented/2026-12-11-neon-postgresql.md).
- Działania: na oddzielnym schemacie gałęzi testowej zmierzono usługi aplikacji z dwoma znaczeniami i z włączonym pomiarem zapytań Prisma, bez logowania parametrów; schemat posprzątano.
- Wyniki: zapis odpowiedzi 6,68 s i 30 zdarzeń SQL, przegląd 1,34 s, utworzenie następnego przydziału 4,70 s. Wiele osobnych zapytań trwało 130–270 ms; część działa równolegle. Wywołania przygotowania FSRS w każdym etapie inicjują konfigurację przez upsert i odczyt, generując kilka dodatkowych zapytań i transakcję. Przydział m.in. ponownie czyta ćwiczenie i znaczenie po zapisie; pobieranie przeglądu wczytuje wszystkie ćwiczenia. Łącznie pomierzone etapy zajęły około 12,7 s.
- Ograniczenia: test uruchomiono lokalnie na gałęzi testowej; pomiar Prisma nie oddziela czasu wykonania SQL od komunikacji sieciowej. Dane i środowisko produkcyjne mogą dawać inne liczby. Warunkowa pętla pomijania kandydatów nie była potrzebna w teście z dwoma gotowymi ćwiczeniami.
- Wynik: reprodukcja opóźnienia przy minimalnej liczbie danych wskazuje na narzut licznych oddzielnych operacji i sekwencyjnych etapów; nie wykazano jednego wolnego zapytania. Nie zmieniano aplikacji ani danych produkcyjnych; tymczasowy skrypt usunięto.
