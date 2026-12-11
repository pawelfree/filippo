# Diagnoza czasu przejścia między ćwiczeniami

- Data: 2026-12-12
- Status: zakończono
- Cel: ustalić przyczynę spowolnienia nauki po migracji z lokalnej bazy do Neon.
- Powiązane: [wcześniejsza diagnoza](2026-12-11-diagnoza-wolnej-nauki-neon.md), [specyfikacja Neon](../specs/implemented/2026-12-11-neon-postgresql.md).
- Analiza: frontend kolejno czeka na zapis odpowiedzi, odczyt przeglądu i utworzenie kolejnego przydziału. Te operacje wykonują szereg zapytań Prisma; wybór może powtórzyć snapshot dla każdego kandydata bez gotowego ćwiczenia. Przegląd pobiera wszystkie ćwiczenia i waliduje je w aplikacji.
- Pomiar: lokalny endpoint /api/study/overview zwrócił HTTP 200 po 2,88 s. Na oddzielnym schemacie gałęzi testowej Neon, z dwoma przygotowanymi znaczeniami, pomiar usług dał: utworzenie pierwszego przydziału 5,71 s, zapis odpowiedzi 11,61 s, przegląd 1,60 s, wybór kolejnego przydziału 5,58 s. Test zaliczony, schemat posprzątany, tymczasowy plik testowy usunięty.
- Ograniczenia: pomiary testowe nie są śladem żądania produkcyjnego i nie pozwalają określić czasu każdego zapytania SQL. Nie zmieniano kodu aplikacji ani danych produkcyjnych.
- Wynik: zweryfikowano, że sam rzeczywisty kod przepływu na Neon może trwać wielokrotnie ponad 10 s; kolejność operacji i liczne oddzielne zapytania ujawniają koszty dostępu zdalnego.
