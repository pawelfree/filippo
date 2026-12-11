# Testy na gałęzi Neon

- Data: 2026-12-11
- Status: zakończono
- Cel: przenieść testy bazodanowe z SQLite na odizolowaną gałąź PostgreSQL w Neon.
- Specyfikacja: [testy Neon](../specs/implemented/2026-12-11-testy-neon.md).
- Działania: utworzono gałąź `filippo-automated-tests` bez danych produkcyjnych; testy tworzą osobne schematy, stosują migracje i usuwają je po zakończeniu. Konfiguracja odrzuca produkcyjny endpoint. Usunięto testowego klienta SQLite i stare migracje; historyczne testy zastąpiono sprawdzeniem aktualnych ograniczeń PostgreSQL i powiązań zadań.
- Poprawki: niekwalifikowane zapytania profilu gramatycznego korzystały z domyślnego schematu PostgreSQL; zastąpiono je operacjami Prisma. Wyszukiwanie znaczeń kwalifikuje schemat połączenia. Przepisano wyzwalacze symulujące błędy transakcji na PostgreSQL.
- Kontrole: `npm run build` oraz `npm test` przeszły; 157 testów, 0 błędów, 208 s. Testy ścieżki nauki, wycofania transakcji i izolacji przeszły na Neon. Test odmowy produkcyjnego endpointu przeszedł. Kontener przebudowano; API Dzisiaj, profilu i znaczeń zwróciło HTTP 200.
- Porządkowanie: usunięto 10 schematów pozostawionych na gałęzi testowej przez przerwane wcześniejsze przebiegi. Dane produkcyjne nie były używane do testów.
- Ograniczenia: testy wymagają sieci, osobnej gałęzi Neon i lokalnego pliku `.env.test.local`; ich czas zależy od połączenia.
- Wynik: testy bazodanowe używają PostgreSQL na oddzielnej gałęzi Neon.
