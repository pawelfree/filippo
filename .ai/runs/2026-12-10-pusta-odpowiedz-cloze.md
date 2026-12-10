# Pusta odpowiedź cloze

Data: 2026-12-10
Status: zakończono lokalnie
Cel: pusta odpowiedź przechodzi od razu do oceny; niepusty niepełny wpis zachowuje ostrzeżenie.
Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
Działania: ostrzeżenie jest stosowane tylko, gdy odpowiedź zawiera tekst; zaktualizowano specyfikację i testy.
Kontrole: kompilacja zasobów przeglądarki; 28/28 testów ekranu cloze, w tym pusta odpowiedź i niepełny wpis z wieloma polami. Bez uruchamiania portu 3000.
Wynik: pusty wpis przechodzi od razu do oceny Again.
