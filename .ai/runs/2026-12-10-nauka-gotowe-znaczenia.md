# Nauka znaczeń z gotowymi ćwiczeniami

Data: 2026-12-10
Status: zakończono
Cel: [liczyć i wybierać wyłącznie znaczenia z poprawnym ćwiczeniem](../specs/implemented/2026-12-10-nauka-gotowe-znaczenia.md).
Ustalenia: licznik zlicza wszystkie nowe znaczenia, wybór jedynie preferuje gotowe i w ostateczności zwraca pozostałe; wcześniejszy oczekujący przydział może blokować ekran.
Działania: dodano wspólną walidację dostępności dla liczników i wyboru cloze, w tym powtórek; nieaktualny oczekujący lub nieudany przydział bez gotowego ćwiczenia nie jest oferowany do wznowienia. Generowanie w tle i zapisane dane pozostają bez zmian. Zachowano możliwość ponawiania historycznych zleceń przez API.
Weryfikacja: testy na izolowanej bazie obejmują brak ćwiczenia, niepoprawną treść, dostępność po generowaniu oraz dawny przydział; 136/136 testów i build poprawne. Nie uruchomiono aplikacji ani OpenAI; dla działającego serwera wymagany jest restart.
