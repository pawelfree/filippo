# Ponawianie paczek znaczeń

Data: 2026-12-10
Status: zakończono
Cel: [ograniczyć ponawianie do najnowszej próby paczki](../specs/implemented/2026-12-10-ponawianie-paczek-znaczen.md).
Działania: interfejs porównywał tekst i uwzględniał tylko późniejszy sukces. Dodano trwałe powiązanie ponowienia z poprzednią próbą i unikalny indeks chroniący przed równoległym ponowieniem. Interfejs ukrywa przycisk starszej próby niezależnie od stanu następcy; serwer odrzuca ponowne żądanie. Po kopii zapasowej zastosowano migrację i powiązano wskazaną przez użytkownika parę zadań; pozostałych dawnych zadań nie łączono na podstawie tekstu.
Weryfikacja: migracje aktualne, integralność bazy poprawna, liczby dotychczasowych rekordów bez zmian; testy ścieżki ponowień 7/7, pełny zestaw 135/135, build poprawny. Aplikacji nie uruchamiano; działający serwer wymaga restartu, by zastosować zmianę.
