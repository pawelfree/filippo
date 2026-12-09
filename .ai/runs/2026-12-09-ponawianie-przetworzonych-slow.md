# Ponawianie zadań generowania znaczeń

Date: 2026-12-09
Status: complete

## Cel

Nie proponować ponowienia nieudanego zadania, jeśli taka sama cała paczka została później przetworzona. Historia i informacje o błędzie pozostają widoczne. Zgodnie z korektą użytkownika nie łączymy słów z różnych paczek.

## Wynik i kontrole

Przycisk znika tylko wtedy, gdy późniejsze zadanie w stanie gotowym ma identyczną całą listę wejściową w tej samej kolejności. Częściowe pokrycie ani słowa z kilku różnych zadań nie są łączone. Historia błędu pozostaje widoczna wraz z informacją o późniejszym przetworzeniu.

`npm run build:browser` i 4 testy ekranu przeszły. Po odświeżeniu widoku w Safari potwierdzono brak przycisku dla wcześniejszych prób wskazanej paczki. Obecny model nie przechowuje identyfikatora pochodzenia paczki, więc powiązanie rozpoznawane jest po identycznej liście i czasie.
