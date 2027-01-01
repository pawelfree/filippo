# Trwałe konteksty cloze

Status: implemented
Implemented: 2026-12-12 — testy rotacji, resetu, dostępności i uzupełniania puli przeszły; uruchomiono lokalnie.
Created: 2026-12-12

Zmiana 2027-01-01: zasadę liczenia dni i resetu po Again zastępuje [nowa specyfikacja](2027-01-01-reset-rotacji-cwiczen.md).

## Problem
Zmienianie zdania co dzień może utrudniać naukę. Użytkownik chce przechodzić do nowego kontekstu po utrwaleniu dotychczasowego.

## Zamierzone zachowanie
FSRS wyznacza terminy. Jedno ćwiczenie pozostaje aktywne do uzyskania poprawnej pierwszej odpowiedzi w trzech różnych dniach Warszawy. Kolejne odpowiedzi tego samego dnia nie zmieniają wyniku dnia. Niepoprawny dzień nie zeruje wcześniejszych poprawnych dni. Po trzecim poprawnym dniu ćwiczenie zachowuje się do końca dnia; w kolejnym dniu wybierane jest niewykorzystane ćwiczenie. Po wyczerpaniu puli nowe ćwiczenia są przygotowywane w tle; bez nowego ćwiczenia nie następuje ciche użycie starego. Reset użycia rozpoczyna nowy cykl bez usuwania historii prób.

## Zakres i kryteria
- [x] Wybór uwzględnia trzy poprawne pierwsze odpowiedzi z różnych dni, błędy i granicę dnia.
- [x] Reset wykorzystania rozpoczyna nowy cykl; historia i FSRS pozostają.
- [x] Wyczerpana pula jest uzupełniana w tle, bez duplikatów i używania starych ćwiczeń po wyczerpaniu.
- [x] Liczniki i dostępność pozostają zgodne; weryfikacja obejmuje rzeczywiste przejścia i izolowaną bazę.

## Pytania
Brak.
