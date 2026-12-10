# Usunięcie kategorii utrwaleń

Data: 2026-12-10
Status: zakończono
Cel: [usunąć pozostałości mechanizmu utrwaleń](../specs/implemented/2026-12-10-usuniecie-utrwalen-statystyki.md).
Ustalenia: historia nadal agreguje stare próby; symulacja wyświetla niezmiennie zerową kategorię, a ekrany nauki przechowują ukryte liczniki.
Działania: usunięto tę kategorię z interfejsu, agregacji statystyk, symulacji, kolejki i kontraktów; wcześniejsze rekordy bazy pozostają bez zmian. Historyczne specyfikacje pozostają jako zapis dawnego działania.
Weryfikacja: kompilacja, 142 testy całego projektu oraz 3 testy widoków statystyk i symulacji; wyszukiwanie w kodzie i interfejsie nie wykazuje pozostałych odwołań. Nie uruchomiono serwera ani OpenAI.
