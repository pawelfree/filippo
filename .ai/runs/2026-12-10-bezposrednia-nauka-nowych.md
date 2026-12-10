# Bezpośrednie rozpoczęcie nowych znaczeń

Data: 2026-12-10
Status: zakończono
Cel: przycisk „Ucz się nowych” rozpoczyna nowe ćwiczenie bez dodatkowego ekranu, zachowując rozpoczęte ćwiczenia i niezapisane odpowiedzi.
Działania: dodano bezpośrednią ścieżkę start=new, sprawdzając zapisany lokalnie i na serwerze przydział przed utworzeniem nowego. Przycisk pozostaje nieaktywny podczas ustalania stanu; brak danych lub błąd nie powodują automatycznego utworzenia zadania.
Weryfikacja: kompilacja interfejsu i 41 testów ekranów nauki; nowy test obejmuje istniejący i zakończony przydział, niezapisaną odpowiedź, brak dostępnych znaczeń i błąd serwera.
