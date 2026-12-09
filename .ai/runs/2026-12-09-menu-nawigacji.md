# Rozwijane menu nawigacji

Date: 2026-12-09
Status: complete

## Cel

Zapobiec nakładaniu się jednocześnie otwartych pozycji nawigacji widocznych na zrzucie użytkownika.

## Wynik i kontrole

Podłączono wspólną obsługę na wszystkich stronach: otwarcie kolejnego menu zamyka poprzednie; kliknięcie poza nawigacją i Escape zamykają menu. Sprawdzono rzeczywiste przełączanie trzech menu i Escape w Safari, a następnie odświeżono istniejącą kartę aplikacji.

`npm test`: 66 testów przeszło, w tym testy nawigacji. Nie uruchomiono dodatkowego serwera.
