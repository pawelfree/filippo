# Polskie znaczenie w rozwiązaniu cloze

Data: 2026-12-10
Status: zakończono z ograniczeniem weryfikacji wizualnej
Cel: [pokazywać polskie wyjaśnienie po wskazaniu odpowiedzi](../specs/implemented/2026-12-10-podpowiedz-znaczenia-cloze.md).
Ustalenie: odpowiedź należy do zapisanego LexicalSense, którego detailsJson przechowuje definition_pl; bieżący przydział nie przekazuje tego pola.
Działania: dodano polskie wyjaśnienie do przydziału i podpowiedź przy każdej podkreślonej grupie; obsługa fokusu, Escape i Enter nie zmienia oceny. Brak danych jest jawny; tekst nie jest interpretowany jako HTML.
Weryfikacja: kompilacja, 150 testów, w tym serwer na izolowanej bazie, wieloznaczność, wiele luk, brak definicji, HTML i obsługa klawiatury. Dostęp do przeglądarki był niedostępny, więc nie sprawdzono efektu wizualnie na żywo. Nie uruchomiono portu 3000 ani OpenAI.
