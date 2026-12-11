# Przyspieszenie nauki Neon

- Data: 2026-12-12
- Status: zakończono częściową poprawę
- Cel: zmniejszyć czas przejścia między ćwiczeniami po migracji do Neon.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [profilowanie](2026-12-12-profilowanie-zapytan-nauki.md): zapis 6,68 s, przegląd 1,34 s, kolejny przydział 4,70 s na izolowanych danych.
- Zmiany: odczyt istniejącej konfiguracji FSRS bez ponownego upsertu; odpowiedź nowego przydziału wykorzystuje już pobrane ćwiczenie; oznaczenie użycia stosuje pojedynczy insert z pominięciem duplikatu.
- Pomiary testowe: zapis 5,62 s, przegląd 0,53 s, kolejny przydział 1,73 s (łącznie 7,88 s). Poprzedni pomiar 12,72 s, zmienność sieci i równolegle działające testy ograniczają porównanie. Pomiar wykonano przed ostatnią zmianą oznaczania użycia. Po restarcie lokalny endpoint przeglądu zwrócił HTTP 200 w 1,56 s.
- Kontrole: build poprawny; 12 testów cloze i FSRS przeszło; dodatkowy test zapisu użycia i odpowiedzi przeszedł po ostatniej zmianie. Porównano odpowiedź utworzonego przydziału z późniejszym odczytem. Tymczasowy skrypt i schemat testowy usunięto.
- Wdrożenie: przebudowano i uruchomiono lokalny kontener Docker; przed restartem nie było aktywnych zadań generowania. Nie wdrażano Cloud Run.
- Otwarte: zapis nadal trwa wiele sekund; trzeba ograniczyć kolejne zapytania wewnątrz transakcji i ponownie zmierzyć. Specyfikacja pozostaje aktywna.
- Wynik: częściowe przyspieszenie, problem nie jest jeszcze całkowicie rozwiązany.
