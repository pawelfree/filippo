# Raporty na żądanie

Data: 2026-12-23
Status: częściowo zakończony

## Cel i specyfikacja
Zmienić funkcjonalność raportów i ograniczyć zbędne odczyty zgodnie ze [specyfikacją](../specs/implemented/2026-12-23-raporty-na-zadanie.md).

## Działania
Dodano pojedynczo otwierane panele, ręczne odświeżanie i śledzenie, które ustaje po zamknięciu lub zakończeniu zadań. Podsumowanie pobiera ograniczone dane statusowe, a historia znaczeń najwyżej 20 pozycji. Ukryte ustawienia nie odczytują inwentarza weryfikacji.

## Kontrole, decyzje i dalsze kroki
Kompilacja i 23 testy związane z raportami i weryfikacją przeszły. Dwa testy design systemu przeszły poza sandboxem, ponieważ wymagają lokalnego serwera. Próba kontroli wizualnej nie powiodła się: host przeglądarki jest niedostępny. Następnie użytkownik wybrał zakres 72 godzin zamiast wczytywania starszych zadań; zobacz [zmianę zakresu](2026-12-23-raporty-72-godziny.md). Pełnej suity i pomiaru produkcyjnego ruchu nie wykonano.
