# Rozpoznawanie słów ze zdjęć

Data: 2026-12-17
Status: zakończony z ograniczeniami

Cel: dodać zdjęcia do procesu dodawania znaczeń. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

Ustalono: obecna kolejka przetwarza włoskie pozycje; sprawdzenie bazy porównuje zapis włoskiego hasła. Potrzebne jest przygotowanie polskich wejść przed tym etapem.

Działania: dodano skill odczytu zdjęcia, endpointy rozpoznawania i przygotowania włoskich odpowiedników oraz interfejs wielokrotnych zdjęć. Niepewne pozycje wymagają decyzji; wyniki są sprawdzane i brakujące zapisywane jako zadania w istniejącej kolejce. W razie błędu użytkownik otrzymuje zachowane pozycje.

Kontrole: build i testy przepływu zdjęć przeszły; kontrola tokenów i zasobów GOV.UK przeszła. Pełny zestaw: 210 testów zaliczonych. Walidator Pythona skilla nie działa bez pakietu yaml; frontmatter sprawdzono istniejącą biblioteką Node. Niedostępny host przeglądarki uniemożliwia wizualną kontrolę. Nie ma próby z rzeczywistym zdjęciem i API.

Decyzje: obecna baza nie ma osobnej tabeli słów czekających na znaczenia; zapis zadania w bazie uruchamia istniejący worker. Sprawdzanie po zapisie hasła nie rozstrzyga wszystkich form ani znaczeń.

Wynik: implementacja i testy automatyczne zakończone. Specyfikacja pozostaje aktywna do sprawdzenia widoku w przeglądarce oraz jakości rozpoznawania na rzeczywistych zdjęciach.
