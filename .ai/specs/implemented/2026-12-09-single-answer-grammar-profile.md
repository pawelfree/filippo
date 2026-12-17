# Jedna odpowiedź cloze i aktualizacja profilu gramatycznego

Status: implemented  
Created: 2026-12-09
Implemented: 2026-12-09 — jeden klucz i trwałe obserwacje gramatyczne wdrożone i sprawdzone testami; zobacz [run](../../runs/2026-12-09-single-answer-grammar-profile.md).

Aktualizacja 2026-12-17: [ćwiczenia wyłącznie słownikowe](2026-12-17-cwiczenia-wylacznie-slownikowe.md) nie mają celu gramatycznego ani obserwacji gramatycznej; pozostałe zasady dla ćwiczeń gramatycznych pozostają aktualne.

## Problem i zachowanie

Ćwiczenie ma dokładnie jedną poprawną pełną odpowiedź; różne znaczenia słowa pozostają osobnymi `LexicalSense` i generują osobne ćwiczenia. Alternatywy odpowiedzi i diagnoza błędów przez AI są poza zakresem. Generator, schemat, walidacja i interfejs mają zapewnić jeden klucz. Istniejących danych nie usuwać bez rozstrzygnięcia wielokluczowych rekordów.

Jedna formalna próba cloze tworzy jedną obserwację głównego celu gramatycznego: odpowiedź poprawna bez pomyłek jest pozytywna z wagą 1; poprawna po jednej pomyłce jest negatywna z wagą 0,5; poprawna po większej liczbie pomyłek oraz odpowiedź błędna lub częściowa są negatywne z wagą 1. Pierwsza litera nie zwiększa licznika. Ocena FSRS jest odrębna. Utrwalenia nie aktualizują profilu ponownie.

## Kryteria akceptacji

- [x] Nowe ćwiczenie ma dokładnie jeden klucz; kilka znaczeń słowa zachowuje niezależne ćwiczenia.
- [x] Wszystkie cztery przypadki aktualizują profil zgodnie z wagami; ocena FSRS nie wpływa na wynik gramatyczny.
- [x] Wpis, obserwacja gramatyczna i ocena FSRS zapisywane są atomowo i idempotentnie; utrwalenie nie tworzy obserwacji.
- [x] Widok profilu i generator korzystają z aktualnych danych po restarcie; dotychczasowe dane profilu zachowane.
- [x] Dotychczasowe wielokluczowe ćwiczenia nie są cicho zmieniane ani usuwane; niezgodność jest jawna.
- [x] Testy i kompilacja przechodzą.

## Open questions

Brak blokujących; dla istniejących prób bez licznika pomyłek nie wyprowadza się wstecznie obserwacji.
