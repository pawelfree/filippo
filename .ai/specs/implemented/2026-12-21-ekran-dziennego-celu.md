# Ekran ukończenia dziennej paczki

Status: implemented  
Created: 2026-12-21
Implemented: 2026-12-21 — wdrożono ekran i trwałe rozliczenie powiadomienia; zobacz [przebieg](../../runs/2026-12-21-ekran-dziennego-celu.md).

## Problem i zachowanie

Podczas nauki nowych znaczeń użytkownik nie otrzymuje informacji o ukończeniu dziennej paczki. Po zapisaniu odpowiedzi kończącej niepustą paczkę pokaż ekran informujący o osiągnięciu celu i umożliwiający powrót na stronę główną. Ukończenie mniejszej dostępnej paczki liczy się tak samo jak w serii dni. Wyświetl komunikat tylko raz w danym dniu warszawskim; ponowne rozpoczęcie nauki pozwala uczyć się ponad cel bez kolejnego ekranu.

## Zakres

Kontynuacja nauki cloze, trwałe rozliczenie jednorazowego komunikatu oraz widok potwierdzenia. Nie zmieniaj dziennego planu, FSRS, możliwości dalszej nauki ani zasad powtórek.

## Kryteria akceptacji

- [x] Po zapisaniu ostatniego znaczenia paczki pojawia się ekran celu; przycisk prowadzi na stronę główną.
- [x] Brak ekranu przed ukończeniem, dla pustej paczki i przy powtórkach; mniejsza paczka działa poprawnie.
- [x] Tego samego dnia nie ma ponownego ekranu przy dalszej nauce, również po restarcie i na innych urządzeniach.
- [x] Ponowienia zapisów i błędy sieci nie gubią odpowiedzi ani nie generują wielu powiadomień.
- [x] Testy i build przechodzą; widok sprawdzono w przeglądarce.

## Otwarte pytania

Brak.
