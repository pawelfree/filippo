# Czyszczenie historii generowania ćwiczeń

Data: 2026-12-10
Status: zakończono lokalnie
Cel: usunąć dotychczasowe wpisy historii generowania ćwiczeń, zachowując możliwość ponowienia zlecenia powiązanego z nieudanym przydziałem.

Działania: sprawdzono relacje oraz stan zleceń i zrobiono kopię SQLite w /private/tmp/filippo-przed-czyszczeniem-logow-20261210.sqlite. Transakcyjnie usunięto zakończone wpisy; jeden nieudany rekord powiązany z przydziałem zachowano jako ukryty, by nie zerwać ponawiania. Widok historii wyklucza ten status, a ponowienie przywraca normalne kolejkowanie. Działające zlecenia są zachowywane.

Kontrole: kompilacja, 16/16 testów modułu tła, w tym ponowienie ukrytego zlecenia; po czyszczeniu 0 widocznych wpisów, 136 ćwiczeń, 28 ocen FSRS, 28 odpowiedzi i 17 obserwacji, jak przed operacją; integralność i klucze obce poprawne. Nie uruchomiono aplikacji ani portu 3000.

Wynik: historia jest wyczyszczona; aby działający serwer użył filtra ukrytego zlecenia, należy go ponownie uruchomić.
