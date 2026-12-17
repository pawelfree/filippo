# Generowanie znaczeń w tle OpenAI

- Status: implemented
- Utworzono: 2026-12-17
- Zastępuje regułę restartu z [wcześniejszej specyfikacji](2026-10-26-asynchronous-lexical-sense-generation.md).

## Problem
Generowanie znaczeń może trwać dłużej niż limit pojedynczego żądania, a restart aplikacji przerywa zlecenie.

## Oczekiwane działanie
OpenAI wykonuje generowanie w trybie background; aplikacja zachowuje identyfikator odpowiedzi i odbiera wynik niezależnie od otwartej strony, również po restarcie.

## Zakres
Zadania generowania znaczeń, trwałe wznowienie, migracja danych i testy. Istniejąca walidacja wyników i decyzje użytkownika pozostają bez zmian. Wyzwalanie pracy przy skalowaniu GCP do zera nie jest przedmiotem tej zmiany.

## Kryteria akceptacji
- [x] Nowe zlecenie uruchamia generowanie background i zapisuje identyfikator przed odczytem wyniku.
- [x] Oczekujące oraz przerwane zadania z identyfikatorem można wznowić bez drugiego wywołania generowania; procesy nie zapisują wyniku dwukrotnie.
- [x] Wynik jest walidowany i zapisywany w dotychczasowym procesie, a błędy są widoczne w administracji.
- [x] Po uzyskaniu informacji, że zadanie trwa, kolejne sprawdzenie następuje po około 20 sekundach.
- [x] Testy obejmują wznowienie, błędy, równoległość oraz istniejący przepływ.

## Otwarte pytania
Brak.

Zakończono 2026-12-17: kryteria spełniono i zweryfikowano testami na odizolowanej bazie Neon.
