# Optymalizacja transakcji i kolejki

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: ograniczyć oddzielne odczyty i zapisy podczas odpowiedzi cloze, przygotowania następnego ćwiczenia oraz odczytu liczników, bez zmiany poprawności i bezpieczeństwa ponowień.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [profilowanie zapisu](2026-12-12-profilowanie-czasu-zapisu.md): 2,57 s transakcji, 2,25 s przygotowania przydziału, 4,82 s łącznie na izolowanych danych.
- Zmiany: transakcja odpowiedzi wykonuje jeden odczyt danych i jedno polecenie zapisu oprócz poleceń transakcyjnych; obliczenie FSRS pozostaje w aplikacji. Kandydat, ćwiczenia, użycie i migawka ocen pochodzą ze wspólnego odczytu. Typowy odczyt liczników wykonuje jedno zapytanie, bez kontroli spójności FSRS; kontrola pozostaje przed nauką.
- Pomiar na izolowanych danych Neon: transakcja 0,91 s, wybór i przydział 0,39 s, całe przejście 1,30 s i 7 operacji SQL; wcześniejszy pomiar 2,57 s, 2,25 s i 4,82 s. Liczniki 0,26 s i 1 zapytanie. Pomiary pojedyncze na rozgrzanej gałęzi, mogą się różnić od aplikacji użytkownika; cel poniżej 1 s pozostaje niespełniony.
- Kontrole: pełny zestaw 172/172 na wersji przed końcowym usunięciem dodatkowego odczytu; następnie 22/22 testy odpowiedzi cloze i serwera HTTP na końcowej wersji. Osobno przeszły porównania FSRS dla nowej i istniejącej karty, wycofanie całej transakcji po błędzie, kolejność i niepełny stan FSRS. Build oraz `git diff --check` poprawne.
- Wdrożenie: przed restartem nie było aktywnych zadań generowania; lokalny kontener przebudowano i uruchomiono bez migracji i bez zmiany regionu. Pierwsze zapytanie trafiło na uruchamiający się serwer, kolejne dwa odczyty `/api/study/overview` zwróciły HTTP 200 po 0,30 s i 0,14 s. Nie zapisywano odpowiedzi w postępie użytkownika ani nie wdrażano Cloud Run.
- Wynik: wymagane scalanie zapisu, odczytów kolejki i liczników działa lokalnie. Cel poniżej 1 s dla całego przejścia nie został osiągnięty w pojedynczym pomiarze testowym; specyfikacja pozostaje aktywna.
