# Wydzielenie modułów funkcjonalnych

Data: 2026-12-09
Status: zakończony

Cel: przygotować i zweryfikować specyfikację podziału funkcjonalnego oraz wdrożyć go lokalnie, zachowując istniejące zachowanie i dane.

Specyfikacja: [moduły funkcjonalne](../specs/implemented/2026-12-09-moduly-funkcjonalne.md).

Działania: analiza kodu i transakcji; przygotowano specyfikację oraz niezależnie przejrzano jej spójność zakresu. Uwagi dotyczące study, resetu, restartu zadań, własności tabel i testów podmiany uwzględniono. Wydzielono serwerową ocenę odpowiedzi, walidację ćwiczenia i adapter OpenAI generatora ćwiczeń; sesja korzysta z portu generatora. Ekran Dzisiaj odczytuje liczbę znaczeń przez częściowy port katalogu.

Kontrole: stan bazowy: 71 testów i build poprawne. Po zmianach `npm test` — 74 testy, `npm run build` — poprawna kompilacja. Testy obejmują podmianę generatora przez kontener i w prawdziwej kolejce w izolowanej bazie oraz podmianę odczytu liczby znaczeń. Test HTTP na porcie tymczasowym wymagał uruchomienia poza sandboxem; proces zakończył się.

Decyzje: bez PR, bez zmian danych użytkownika lub schematu; zachowano API i transakcje. W tym punkcie implementacja nie była jeszcze kompletna; dalsze działania i końcowy wynik zapisano poniżej.

Następny krok na tym etapie: wydzielić pozostałe kontrakty i przeprowadzić pełną kontrolę.


## Kontynuacja

Wydzielono katalog znaczeń i generator znaczeń za portami; zapis propozycji i znaczenia pozostaje w jednej transakcji. Wyodrębniono workery obu rodzajów generowania i port magazynu zadań ćwiczeń. Wprowadzono porty katalogu ćwiczeń, wyboru nauki, planowania FSRS oraz obserwacji profilu i wspólny kontekst transakcji; testuje się wycofanie oceny po błędzie profilu. Wprowadzono porty informacji dla Dzisiaj i częściową kontrolę granic importów oraz dostępu do danych. Zmiany pozostają lokalne.

Zadania pozostałe na tym etapie: odseparować StudyService i statystyki od obcych tabel i szczegółów FSRS; dokończyć granice profilu, taksonomii, zadań i sesji oraz weryfikację. Ich wykonanie zapisano poniżej.

Dodatkowo wydzielono reguły odpowiedzi w przeglądarce; testy ekranu przeszły. Po całej kontynuacji `npm run build` i `npm test` przeszły (76 testów). To nie jest potwierdzenie wszystkich kryteriów specyfikacji.


## Zakończenie — 2026-12-09

Wydzielono katalogi, generatory i workery znaczeń oraz ćwiczeń, ocenę odpowiedzi, sesje, planowanie, profil, taksonomię, silniki postępów i wspólną jednostkę pracy. StudyService korzysta z portów zamiast cudzych tabel; przekrojowy model odczytu statystyk jest opisanym wyjątkiem infrastrukturalnym. Składanie i wymiana implementacji: [dokumentacja](../../docs/moduly-funkcjonalne.md). Dodano testy podmiany w Nest, braku cykli, granic, stronicowania, rollbacku oraz restartu workera.

Końcowe sprawdzenie: `npm test` 89/89, `npm run build` poprawny, `git diff --check` poprawny. Opcje nauki sprawdzono w Safari w osobnej karcie; wykonanie odpowiedzi sprawdzają testy JSDOM i integracyjne na tymczasowej bazie. Zewnętrzny OpenAI nie był wywoływany. Działający wcześniej serwer użytkownika nie był zatrzymywany ani restartowany; do uruchomienia nowego kodu backendu wymaga restartu przez użytkownika.

Wynik: kryteria specyfikacji spełnione i specyfikację przeniesiono do implemented. Bez PR, bez migracji i bez zmian danych użytkownika.
