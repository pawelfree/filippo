# Wydzielenie modułów funkcjonalnych

Data: 2026-12-09
Status: w toku

Cel: przygotować i zweryfikować specyfikację podziału funkcjonalnego oraz wdrożyć go lokalnie, zachowując istniejące zachowanie i dane.

Specyfikacja: [moduły funkcjonalne](../specs/2026-12-09-moduly-funkcjonalne.md).

Działania: analiza kodu i transakcji; przygotowano specyfikację oraz niezależnie przejrzano jej spójność zakresu. Uwagi dotyczące study, resetu, restartu zadań, własności tabel i testów podmiany uwzględniono. Wydzielono serwerową ocenę odpowiedzi, walidację ćwiczenia i adapter OpenAI generatora ćwiczeń; sesja korzysta z portu generatora. Ekran Dzisiaj odczytuje liczbę znaczeń przez częściowy port katalogu.

Kontrole: stan bazowy: 71 testów i build poprawne. Po zmianach `npm test` — 74 testy, `npm run build` — poprawna kompilacja. Testy obejmują podmianę generatora przez kontener i w prawdziwej kolejce w izolowanej bazie oraz podmianę odczytu liczby znaczeń. Test HTTP na porcie tymczasowym wymagał uruchomienia poza sandboxem; proces zakończył się.

Decyzje: bez PR, bez zmian danych użytkownika lub schematu; zachowano API i transakcje. Implementacja nie jest kompletna: katalogi, sesja, zadania, FSRS, profil i taksonomia nie mają wszystkich docelowych granic; część kodu nadal bezpośrednio odczytuje tabele innych funkcji. Specyfikacja pozostaje aktywna, a jej kryteria niezaznaczone.

Następny krok: wdrożyć i zweryfikować kontrakty katalogu znaczeń i generatora znaczeń, a następnie wydzielić katalog ćwiczeń, obsługę zadań, transakcyjny port FSRS/profilu oraz koordynator sesji zgodnie ze specyfikacją.
