# Widok decyzji weryfikacji

Data: 2026-12-12  
Status: zakończono

Cel: pokazywać liczbę ćwiczeń oczekujących na sprawdzenie lub automatyczną poprawę, szczegóły tylko dla decyzji i usuwać licznik prób z uwag. Powiązana [specyfikacja](../specs/implemented/2026-12-12-automatyczna-poprawa-weryfikacji.md).

Wynik: podsumowanie liczy łącznie niesprawdzone i oczekujące na poprawę oraz osobno wymagające decyzji; tabela zawiera wyłącznie wymagające decyzji. Treść uwagi pozostaje dostępna bez licznika prób. Zasady automatycznej poprawy nie zmieniły się.

Kontrole: kompilacja przeglądarki i stylów, sześć testów widoku i GOV.UK; po sprawdzeniu braku aktywnych generacji przebudowano kontener. Żądanie HTTP potwierdziło nowy skrypt. Testy widoku używają JSDOM; rzeczywisty host przeglądarki był wcześniej niedostępny w tej sesji.
