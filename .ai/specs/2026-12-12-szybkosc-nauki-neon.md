# Szybkość nauki z bazą Neon

- Status: active
- Utworzono: 2026-12-12

## Problem
Zapis odpowiedzi i wyświetlenie kolejnego ćwiczenia trwa wiele sekund po przeniesieniu bazy z lokalnej do zdalnego PostgreSQL.

## Oczekiwane działanie
Przejście między ćwiczeniami powinno wykonywać mniej zbędnych operacji zdalnych, przy zachowaniu poprawności ocen, kolejki i danych.

## Zakres
Ścieżka zapisu odpowiedzi, odświeżenia stanu i wyboru kolejnego ćwiczenia. Zmiany nie mogą naruszyć zachowania FSRS, idempotencji, konfliktów ani przejścia między powtórkami i nowymi znaczeniami.

## Kryteria akceptacji
- [x] Pomiar tej samej ścieżki na izolowanych danych Neon przed zmianą i po niej.
- [ ] Ograniczone zbędne zapytania i oczekiwanie między etapami; pozostał wielosekundowy zapis odpowiedzi.
- [x] Testy zapisu, kolejki, wznowień i konfliktów przechodzą dla wykonanych zmian.
- [x] Udokumentowano wyniki i pozostałe ograniczenia.
- [x] Zapis odpowiedzi i pobranie kolejnego ćwiczenia odbywają się w jednym żądaniu z bezpiecznym ponowieniem i zachowaniem potwierdzenia przejścia do nowych słów.
- [x] Transakcja odpowiedzi wykonuje mniej niezależnych operacji przy zachowaniu FSRS, obserwacji gramatyki i idempotencji.
- [x] Liczniki i wybór gotowych ćwiczeń nie pobierają wszystkich treści przy każdym odczycie, zachowując istniejącą walidację.
- [x] Testy i pomiary obejmują cały przepływ oraz ponowienie po utracie odpowiedzi.
- [x] Transakcja cloze łączy odczyty wejściowe oraz powiązane zapisy, zachowując istniejące zabezpieczenia i kolejność oceny.
- [x] Przygotowanie kolejnego ćwiczenia ogranicza liczbę odrębnych odczytów, zachowując pierwszeństwo i walidację materiału.
- [x] Typowy odczyt liczników pobiera liczby i najbliższy termin w jednym zapytaniu, bez zbędnej kontroli spójności FSRS; kontrola pozostaje przed nauką.
- [x] Zmierzono osobno zapis oraz przygotowanie kolejnego ćwiczenia po zmianach i porównano z punktem odniesienia.

## Otwarte kwestie
- Jaki będzie czas przy danych i regionie faktycznego wdrożenia?
- Cel poniżej 1 sekundy nie został jeszcze osiągnięty w pomiarze testowym; nie traktować częściowej optymalizacji jako jego spełnienia.

Powiązane: [profilowanie](../runs/2026-12-12-profilowanie-zapytan-nauki.md), [pierwsza poprawka](../runs/2026-12-12-przyspieszenie-nauki-neon.md), [przebudowa przepływu](../runs/2026-12-12-przebudowa-przeplywu-nauki.md).
