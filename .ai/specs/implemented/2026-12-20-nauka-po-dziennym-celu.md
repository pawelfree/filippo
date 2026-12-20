# Nauka po ukończeniu dziennego celu

Status: implemented  
Utworzono: 2026-12-20

Ukończono: 2026-12-20 — kryteria spełnione i sprawdzone.

## Problem i oczekiwane zachowanie

Dzienna paczka błędnie ogranicza naukę nowych znaczeń. Po jej ukończeniu użytkownik nadal może uczyć się dostępnych nowych znaczeń. W pierwszej kolejności realizuje pozostałe dostępne znaczenia paczki.

## Zakres

Kolejka nauki cloze i liczniki jej dostępności. Cel, ustalona zawartość paczki, jej postęp i serie pozostają niezależne od dodatkowych znaczeń. Dostępne są wyłącznie znaczenia ze zweryfikowanym ćwiczeniem.

## Kryteria akceptacji

- [x] Kolejka wybiera dostępne pozycje paczki przed pozostałymi, a po jej zakończeniu pozwala kontynuować nowe znaczenia.
- [x] Liczniki i ekran nauki pozwalają zacząć lub kontynuować, gdy poza paczką są dostępne nowe znaczenia.
- [x] Dodatkowe znaczenia nie zmieniają dziennej paczki ani serii i nie omijają weryfikacji ćwiczeń.
- [x] Powtórki, pusta pula, przejście dnia oraz błędy są sprawdzone testami.

## Otwarte pytania

Brak.

[Przebieg](../../runs/2026-12-20-nauka-po-dziennym-celu.md); [dzienna paczka](2026-12-20-dzienna-paczka-nowych-znaczen.md).
