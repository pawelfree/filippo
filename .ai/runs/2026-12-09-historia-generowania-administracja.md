# Historia generowania w administracji

Date: 2026-12-09
Status: complete

## Cel

Przenieść historię generowania ćwiczeń z ekranu nauki do osobnego widoku administracyjnego. Podczas nauki zachować bieżący postęp, błędy i ponawianie przygotowania.

## Wynik i kontrole

Przeniesiono historię i filtry do widoku „Administracja”, dostępnego w nawigacji. Ekran nauki nie pobiera ani nie pokazuje historii; bieżące przygotowanie pokazuje swój postęp, błędy i ponowienie.

`npm test`: 63 testy przeszły, w tym testy historii i trwającej sesji. W Safari sprawdzono brak historii na ekranie nauki oraz jej obecność w administracji. Odświeżono otwartą kartę nauki; nie uruchamiano dodatkowego serwera.
