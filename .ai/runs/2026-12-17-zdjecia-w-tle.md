# Zdjęcia w tle

Data: 2026-12-17
Status: zakończony z ograniczeniami

Cel: trwałe zadania rozpoznawania zdjęć i ich historia w administracji. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).

Ustalenia: bieżąca przeglądarka sama wykonuje rozpoznawanie, przetwarzanie i sprawdzanie; istniejący worker znaczeń korzysta z kolejki w PostgreSQL. Potrzebne osobne zadania zdjęć i przeniesienie całego przebiegu na serwer.

Działania: dodano migrację i trwałe zadania zdjęć, worker ze wznowieniem po wygaśnięciu dzierżawy i atomowym przekazaniem pozycji do kolejki znaczeń, asynchroniczne wysyłanie oraz rejestr wyników i błędów w administracji. Obrazy są usuwane z rekordu po zakończeniu. Początkowo dodano stałą instancję i CPU poza żądaniami. Użytkownik zakwestionował potrzebę stałej instancji; wycofano oba ustawienia. Pozostaje zaprojektować uruchamianie pracy w tle na Cloud Run przy skalowaniu do zera.

Kontrole: build, pełne 212 testów oraz 10 testów ukierunkowanych, w tym baza Neon, wznowienie, duplikaty, administracja, zasoby GOV.UK i konfiguracja wdrożenia. Model rozpoznawania był zastąpiony atrapą. Rzeczywista przeglądarka i zdjęcie nie zostały sprawdzone.

Wynik: Implementacja wymaga jeszcze mechanizmu pracy przy skalowaniu Cloud Run do zera; migracja i wdrożenie nie zostały wykonane. Specyfikacja pozostaje aktywna do sprawdzenia na rzeczywistym zdjęciu w interfejsie.

2026-12-17: Użytkownik zabronił zapisywania zdjęć w bazie. Niewdrożony model, migrację i worker usunięto; wcześniejsze testy dotyczyły wycofanego wariantu. Zobacz [wycofanie](2026-12-17-bez-zdjec-w-bazie.md).
