# Ustawienia FSRS na starszym serwerze

Data: 2026-12-09
Status: zakończono

Cel: przywrócić widoczność i możliwość edycji ustawień FSRS.
Powiązana praca: [ekran ustawień FSRS](2026-12-09-konfiguracja-fsrs.md).

Przyczyna: stary proces serwera odpowiadał stroną HTML na żądanie nowego API konfiguracji. Formularz nie mógł odczytać ani zapisać ustawień; brak jawnych nadpisań nie jest błędem.

Działania: sprawdzono brak aktywnego generowania i uruchomiono aktualny serwer na porcie 3000. Komunikat dla starszego serwera wskazuje teraz potrzebę ponownego uruchomienia. Nie zmieniano ustawień FSRS.

Kontrole: endpoint zwraca rzeczywiste wartości domyślne; w Safari wyświetlono formularz, w tym 0,9 oraz włączone krótkie odstępy. Testy formularza: 2/2. Zapisywanie było wcześniej przetestowane z osobną bazą.
