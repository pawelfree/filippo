# Migracja Neon do Frankfurtu

- Data: 2026-12-12
- Status: zakończono lokalne przełączenie; wdrożenie chmurowe pozostaje na poprzedniej bazie.
- Cel: przenieść bazę aplikacji z USA do europejskiego regionu Neon.
- Specyfikacja: [Migracja Neon do Europy](../specs/2026-12-12-migracja-neon-europa.md).
- Utworzono projekt Neon we Frankfurcie oraz osobną gałąź testową. Przeniesiono dane ze spójnej migawki, bez zatrzymywania aplikacji na czas kopiowania.
- Wyniki wcześniejszych kontroli: 19 tabel zgodnych z migawką; w kopii próbnej zgodne kolumny, indeksy, ograniczenia, wyzwalacze i funkcje. Test przepływu ćwiczenia na europejskiej gałęzi przeszedł.
- Na polecenie użytkownika nie sprawdzano ponownie zmian w źródle przed przełączeniem. Użytkownik potwierdził, że nic się nie działo; ewentualne zapisy po wykonaniu migawki nie zostały przeniesione.
- Zaktualizowano lokalną konfigurację bazy, gałęzi testowej i kontekst Neon. Kontener lokalny odtworzono, aby wczytał nowe ustawienia; polecenie zakończyło się pomyślnie.
- Stary projekt pozostaje dostępny. Wdrożenie chmurowe i jego konfiguracja nie zostały przełączone, zgodnie z zakresem wskazanym przez użytkownika.
