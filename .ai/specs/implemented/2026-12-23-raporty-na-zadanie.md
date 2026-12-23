# Raporty na żądanie

Status: implemented
Created: 2026-12-23

## Problem
Raporty cyklicznie pobierają historie i pełny inwentarz ćwiczeń, nawet bez zainteresowania użytkownika szczegółami.

## Zamierzone zachowanie i zakres
Podsumowanie procesów jest widoczne i aktualizowane po wejściu oraz na żądanie. Pozostałe sekcje raportów są początkowo zamknięte; jednocześnie może być otwarta jedna. Otwarcie pobiera jej dane. Śledzenie jest świadomie włączane w otwartej historii, wyłączane po zamknięciu i nie wznawia się automatycznie. Ręczne odświeżanie i dotychczasowe dane, filtry, akcje oraz odnośniki pozostają dostępne. Zadania działają niezależnie od ekranu. Ukryte ustawienia nie pobierają pełnego inwentarza weryfikacji.

Historie pokazują zadania utworzone w ciągu ostatnich 72 godzin, bez limitu liczby pozycji. Listy pobierają wyłącznie pola potrzebne do wiersza i akcji; treść szczegółów i komunikatów jest pobierana po kliknięciu. Podsumowanie obejmuje błędy z ostatnich 72 godzin oraz wszystkie zadania w toku, w tym starsze. Rekordy nie są usuwane.

## Kryteria akceptacji
- [x] Jedna otwarta sekcja, dostępna klawiaturą; odnośniki otwierają właściwą sekcję.
- [x] Dane sekcji pobierane przy otwarciu, automatyczne śledzenie wyłącza się przy zamknięciu i po zakończeniu pracy.
- [x] Podsumowanie jest aktualne po wejściu i ręcznym odświeżeniu; błędy są widoczne.
- [x] Ukryte sekcje nie wykonują okresowych odczytów, a pełny inwentarz weryfikacji nie jest odczytywany na ekranie raportów.
- [x] Testy i kontrola design systemu oraz widoku przechodzą lub ograniczenia są zapisane.
- [x] Wszystkie trzy historie obejmują ostatnie 72 godziny bez limitu, a ich szczegóły są pobierane dopiero na żądanie.
- [x] Podsumowanie uwzględnia starsze aktywne procesy i nie pobiera zawartości szczegółów.

## Pytania otwarte i postęp
Zakres 72 godzin zastąpił wcześniejszą propozycję stronicowania starszej historii. Kontrola wizualna w przeglądarce nie była możliwa, ponieważ host przeglądarki jest niedostępny; testy ekranów w JSDOM i design systemu przeszły. Zapytania sprawdzono na odizolowanej bazie Neon. Zobacz [pierwszy dziennik](../../runs/2026-12-23-raporty-na-zadanie.md) i [zmianę zakresu](../../runs/2026-12-23-raporty-72-godziny.md).

Przeniesiono do implemented 2026-12-23: kryteria spełniono, ograniczenie kontroli wizualnej zapisano.
