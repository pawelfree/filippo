# Przywrócenie pełnych danych znaczeń

Date: 2026-12-09
Status: complete; uruchomiony serwer wymaga restartu

## Cel

Przywrócić zakres informacji o znaczeniu z poprzedniego widoku, zgodnie z korektą użytkownika, w [przeglądzie znaczeń](../specs/2026-12-09-przeglad-znaczen-administracja.md).

## Wynik i kontrole

Przywrócono część mowy, język i wersję zapisu, polskie odpowiedniki, użycie, przykłady z ich pochodzeniem i źródłem oraz zakres potwierdzany przez źródła. Karty są początkowo rozwinięte. Odczyt uwzględnia również starsze częściowe dane, które wcześniejsza walidacja pomijała.

`npm run build` i 7 testów przeglądu oraz zapisanych znaczeń przeszły. Działający proces użytkownika nadal wymaga restartu, by zwracać pełne szczegóły; ekran sygnalizuje starszy serwer. Nie restartowano go ani nie zmieniano danych użytkownika.
