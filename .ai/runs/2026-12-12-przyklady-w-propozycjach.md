# Odpowiedniki i przykłady w propozycjach

- Data: 2026-12-12
- Status: wdrożono lokalnie; oczekuje weryfikacji wizualnej
- Cel: wyświetlić na kartach propozycji zapisane polskie odpowiedniki i przykłady z tłumaczeniami.
- Specyfikacja: [Odpowiedniki i przykłady propozycji](../specs/2026-12-12-odpowiedniki-i-przyklady-propozycji.md).
- Karty pokazują polskie odpowiedniki oraz wszystkie dostępne zdania włoskie i polskie tłumaczenia; brakujące pola są pomijane. Definicja pozostaje edytowalna.
- Testy zapisu i ekranu 3/3, odświeżania i historii 7/7 oraz design systemu 2/2; build przeglądarki i git diff --check poprawne.
- W czasie wdrożenia trwało generowanie w tle: skrypt zaktualizowano w działającym kontenerze bez restartu, a nowy obraz zbudowano osobno. Serwer zwraca skrypt z nowymi etykietami HTTP 200.
- Brak wizualnej weryfikacji: host przeglądarki jest niedostępny. Następny krok: sprawdzić widok w rzeczywistej przeglądarce.
- Po informacji użytkownika o zakończeniu generowania kontener uruchomiono ponownie z przygotowanego obrazu; strona i nowy skrypt zwracają HTTP 200.
