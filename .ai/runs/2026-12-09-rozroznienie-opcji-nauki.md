# Wyraźne rozróżnienie opcji nauki

Date: 2026-12-09
Status: complete

## Cel i ustalenia

Wyjaśnić zgłoszenie dotyczące jednakowego wyglądu przejść. W prawdziwej przeglądarce sprawdzono, że kontynuacja pokazuje ćwiczenie, a opcje formularz wyboru; oba widoki miały jednak wspólny tytuł i historię generowania. Należy wyraźnie nazwać ekran opcji i ograniczyć niepotrzebną na nim treść, zachowując istniejącą sesję.

## Zmiana i kontrole

- Ekran opcji ma osobny tytuł, opis i nagłówek wyboru; nie pokazuje historii generowania. Po rozpoczęciu sesji przywraca się układ ekranu ćwiczenia i historia.
- W uruchomionej przez użytkownika aplikacji sprawdzono oba przejścia w Safari: opcje pokazują wybór nauki, kontynuacja pokazuje bieżące ćwiczenie. Przywrócono ekran Dzisiaj; bez rozpoczęcia nowej sesji i bez własnego serwera.
- `npm run build:browser` zakończył się pomyślnie; 24 testy ekranów przeszły. Działający serwer użytkownika pozostawiono bez zmian.
