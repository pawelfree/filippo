# Raporty z ostatnich 72 godzin

Data: 2026-12-23
Status: zakończony

## Cel
Zmienić zakres i sposób pobierania raportów zgodnie ze [specyfikacją](../specs/implemented/2026-12-23-raporty-na-zadanie.md).

## Działania i decyzje
Trzy listy obejmują ostatnie 72 godziny bez limitu pozycji i pobierają pola wierszy. Okna informacji i szczegółów pobierają dane po kliknięciu; spóźnione odpowiedzi nie nadpisują ponownie otwartych okien. Podsumowanie agreguje bieżące statusy z ostatnich 72 godzin oraz starsze aktywne zadania. Zachowano filtry, ponowienia i częściowe błędy generowania ćwiczeń.

## Kontrole i wynik
Kompilacja i 30 testów ekranów oraz design systemu przeszły. Test na odizolowanej gałęzi Neon potwierdził filtr dat, kategorie częściowych błędów, szczegóły i starsze aktywne zadania; sandbox blokował DNS, więc test wykonano poza sandboxem. Wizualna kontrola w rzeczywistej przeglądarce nie była możliwa: host przeglądarki pozostaje niedostępny. Nie mierzono produkcyjnego ruchu w bazie.
