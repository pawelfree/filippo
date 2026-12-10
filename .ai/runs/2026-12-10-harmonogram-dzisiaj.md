# Dzisiejsze terminy w harmonogramie

Data: 2026-12-10
Status: zakończono lokalnie
Cel: lista zaplanowanych terminów rozpoczyna się od dzisiaj, uwzględniając terminy jeszcze przed nami w dniu bieżącym.
Specyfikacja: [statystyki nauki](../specs/implemented/2026-10-26-fsrs-learning-statistics.md).
Działania: lista 7/30 dni zaczyna się od bieżącego dnia; terminy, które już minęły, nadal są liczone osobno jako zaległe. Wiersz Dziś pojawia się również przy zerowym stanie. Doprecyzowano opisy interfejsu.
Kontrole: kompilacja, 132/132 testów, w tym test ekranu, rozdziału terminów minionych i przyszłych, końca zakresu i zmiany czasu Warszawy; kompilacja GOV.UK. Nie uruchomiono serwera ani portu 3000.
Wynik: lista pokazuje dzisiejsze przyszłe terminy oraz kolejne dni do wybranego zakresu.
