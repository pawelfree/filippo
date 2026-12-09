# Generowanie znaczeń w administracji

Date: 2026-12-09
Status: complete

## Cel

Przenieść historię zadań generowania znaczeń do administracji, pozostawiając zatwierdzanie propozycji w Słownictwie oraz widoczną informację o trwającym generowaniu lub wymagającym uwagi błędzie.

## Wynik i kontrole

W Administracji dodano osobną historię generowania znaczeń z filtrowaniem, stronicowaniem i ponawianiem zadań. Słownictwo zachowuje propozycje i komunikat o aktualnym stanie; ręczne odświeżanie statusu nie nadpisuje edytowanej propozycji. Błąd odczytu zadań nie blokuje propozycji.

`npm test`: 70 testów przeszło. W działającej aplikacji sprawdzono w Safari brak historii na ekranie propozycji i obecność obu historii w Administracji; nie ponawiano żadnych zadań ani nie uruchamiano dodatkowego serwera.
