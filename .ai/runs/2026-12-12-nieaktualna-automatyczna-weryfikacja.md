# Nieaktualna automatyczna weryfikacja

Data: 2026-12-12  
Status: zakończono

Cel: ustalić, dlaczego działająca aplikacja pokazuje przycisk ręcznej poprawy, i udostępnić aktualny przebieg. Specyfikacja: [automatyczna poprawa](../specs/implemented/2026-12-12-automatyczna-poprawa-weryfikacji.md).

Odtworzenie: odczyt skryptu aplikacji na porcie 3000 zwracał `oldButton: true`, `auto: false`; lokalny kod źródłowy i zbudowany skrypt zawierały nowy przebieg. Port obsługiwał kontener ze starszym obrazem; lokalny build nie aktualizował tego obrazu.

Sprawdzono brak aktywnych zadań generowania, a następnie przebudowano i odtworzono kontener przez `docker compose up -d --build`. Kontrola HTTP działającego serwera zwróciła `oldButton: false`, `auto: true`, `newLabel: true`. Przeglądarka z otwartą wcześniej stroną wymaga odświeżenia. Sprawdzenie nie uruchamiało poprawiania rzeczywistych ćwiczeń.
