# Automatyczne oceny cloze

Data: 2026-12-15
Status: zakończono

Cel: automatycznie zapisywać wybrane proponowane oceny i przechodzić do następnego ćwiczenia. Powiązana specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Użytkownik doprecyzował: tylko Easy. Po zatwierdzeniu poprawnej odpowiedzi bez pomyłek wysyłana jest ocena Easy z dotychczasowym trwałym identyfikatorem i mechanizmem ponawiania. Good, Hard i Again zachowują ręczny wybór. Wznowione wcześniejsze ekrany oceny nadal są dostępne.

Kontrole: kompilacja oraz 44 testy ekranu przeszły; sprawdzono automatyczny zapis, przejście dalej, wybór pozostałych ocen oraz ponowienie po błędzie bez zmiany identyfikatora. Obraz Dockera przebudowano, kontener uruchomiono ponownie.
