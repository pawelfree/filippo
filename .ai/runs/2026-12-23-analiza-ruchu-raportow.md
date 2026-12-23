# Analiza ruchu ekranu raportów

Data: 2026-12-23
Status: zakończony

## Cel
Zaproponować ograniczenie ruchu w bazie generowanego przez ekran raportów.

## Powiązane specyfikacje
- [Podział administracji i raporty](../specs/2026-12-18-podzial-administracji-raporty.md)
- [Przegląd administracji](../specs/2026-12-17-przeglad-administracji.md)

## Działania i ustalenia
Przeanalizowano skrypty przeglądarki, endpointy oraz odczyty historii i weryfikacji. Trzy historie odświeżają się co 10 sekund; skrypt weryfikacji co 5 sekund pobiera stan i cały inwentarz ćwiczeń, także przy ukrytej sekcji ustawień. Historia generowania znaczeń nie ma limitu w odczycie bazy. Osobny skrypt powiadomień odpytuje błędy co 30 sekund.

## Kontrole i decyzje
Analiza statyczna kodu; nie mierzono produkcyjnego ruchu ani czasu zapytań. Zaproponowano ograniczenie odpytywania, odczyt na żądanie i stronicowanie oraz pomiar przed i po. Nie zmieniano zachowania aplikacji.

## Nierozstrzygnięte kwestie i wynik
Do uzgodnienia oczekiwana szybkość aktualizacji oraz zakres historii. Przekazano propozycję użytkownikowi.
