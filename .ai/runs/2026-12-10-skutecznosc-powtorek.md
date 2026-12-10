# Skuteczność powtórek FSRS

Data: 2026-12-10
Status: zakończono lokalnie
Cel: drugi wskaźnik skuteczności liczy wszystkie należne powtórki w wybranym zakresie, zgodnie z obecnym mechanizmem FSRS.
Specyfikacja: [statystyki nauki](../specs/implemented/2026-10-26-fsrs-learning-statistics.md).

Działania: przeniesiono zliczanie należnych ocen przed filtr pierwszej oceny dnia. Ogólny wskaźnik pozostaje oparty na pierwszej ocenie znaczenia danego dnia. Usunięto sugestię bezpośredniego porównania wskaźnika wszystkich powtórek z celem FSRS i opisano jego zakres na ekranie.

Kontrole: kompilacja, 130/130 testów, w tym kilka powtórek po pierwszej nauce znaczenia i niezależność ogólnego wskaźnika. Odczyt obecnej bazy bez zapisu: powtórki 35/55 (63,6%), ogółem 17/45 (37,8%). Nie uruchomiono aplikacji ani portu 3000.

Wynik: po ponownym uruchomieniu serwera wskaźnik obejmuje wszystkie należne oceny z wybranego okresu.
