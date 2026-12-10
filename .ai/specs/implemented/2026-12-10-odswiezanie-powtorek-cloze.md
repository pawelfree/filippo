# Odświeżanie dostępnych powtórek

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — terminy, okresowa kontrola i powrót do karty odświeżają stan.

## Problem i zachowanie
Na ekranie cloze powtórki pojawiają się bez odświeżenia tylko po niektórych ścieżkach nauki. Po każdym odczycie stanu aplikacja planuje kontrolę na najbliższy termin FSRS, dodatkowo sprawdza stan co 10 minut i po powrocie do widocznej karty. Ekran wyboru aktualizuje liczniki i przyciski; po zakończeniu nauki oczekującej na kolejną powtórkę można automatycznie rozpocząć należne ćwiczenie. Nie wolno przerywać aktywnego zadania lub niezapisanej odpowiedzi ani tworzyć duplikatów przy równoczesnych odświeżeniach.

## Kryteria akceptacji
- [x] Termin, cykl 10 minut i powrót do karty odświeżają stan.
- [x] Wybór nie rozpoczyna automatycznie nauki, oczekiwanie po nauce uruchamia należną powtórkę.
- [x] Aktywne ćwiczenie i odpowiedź nie są przerywane; równoległe odświeżenia nie tworzą duplikatów.
- [x] Testy obejmują zegary, powrót do karty i powyższe stany.

## Otwarte pytania
Brak.
