# Potwierdzanie niepełnej odpowiedzi cloze

Data: 2026-12-10
Status: zakończono lokalnie
Cel: przed oceną oznaczyć niepełną odpowiedź na czerwono i umożliwić jej uzupełnienie; zmiana tekstu resetuje ostrzeżenie.
Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Działania: dodano wykrywanie niepełnych pól, oznaczanie całej wpisanej treści na czerwono i opis stanu dostępny bez koloru. Kolejne zatwierdzenie bez zmian otwiera oceny; edycja przywraca normalne kolorowanie i ponowne sprawdzenie. Ostrzeżenie nie zwiększa licznika pomyłek i zachowuje się po odświeżeniu.

Kontrole: kompilacja, 123/123 testów, w tym pusty wpis, osobne luki, ponowne ostrzeżenie po zmianie, uzupełnienie i przejście do ocen; bez uruchamiania portu 3000. Fizycznego ekranu dotykowego i czytnika ekranu nie sprawdzano.

Wynik: funkcja dostępna po przeładowaniu aplikacji z nowymi zasobami.

Korekta 2026-12-10: ostrzeżenie liczy się jako pomyłka; zobacz [zmianę](2026-12-10-pomylka-niepelna-odpowiedz.md).
