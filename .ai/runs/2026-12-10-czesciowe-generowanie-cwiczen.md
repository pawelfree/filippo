# Częściowe wyniki generowania ćwiczeń

Data: 2026-12-10
Status: zakończono
Cel: [poprawnie prezentować częściowe wyniki](../specs/implemented/2026-12-10-czesciowe-generowanie-cwiczen.md).
Ustalenie: zakończony wynik z choć jedną odrzuconą pozycją otrzymuje stan failed; widok opisuje każdą nieudaną pozycję jako brak ćwiczeń dla całego znaczenia.
Działania: dodano stan zakończonej paczki z błędami, filtr i opis liczby nieudanych ćwiczeń. Brak zapisanego ćwiczenia jest opisany tylko dla znaczenia z osobnym wpisem niepowodzenia; dawne wyniki z rozliczonymi pozycjami są rozpoznawane podczas odczytu bez zmian w bazie.
Weryfikacja: kompilacja i 146 testów, w tym częściowy wynik, stare rekordy, faktyczne przerwanie i brak wszystkich ćwiczeń. Nie wysyłano żądań do OpenAI ani nie zmieniano danych użytkownika.
