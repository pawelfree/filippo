# Polskie znaczenie w rozwiązaniu cloze

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — znaczenie pochodzi z przypisanego LexicalSense i pojawia się po wskazaniu odpowiedzi.

## Problem i zachowanie
W prawidłowym zdaniu uczeń widzi podkreśloną odpowiedź, ale nie może sprawdzić przypisanego do niej znaczenia. Po najechaniu na podkreśloną odpowiedź lub ustawieniu fokusu ma pojawić się zapisane polskie wyjaśnienie konkretnego znaczenia ćwiczenia. Każda grupa luk tego ćwiczenia pokazuje to samo wyjaśnienie. W razie braku polskiego wyjaśnienia aplikacja informuje o jego braku; nie zgaduje ani nie korzysta z innego znaczenia.

## Kryteria akceptacji
- [x] Przydział przekazuje wyjaśnienie z właściwego znaczenia, również po wznowieniu.
- [x] W rozwiązaniu podpowiedź działa myszą i klawiaturą, nie odsłania się przed oceną i nie zatwierdza oceny.
- [x] Brak wyjaśnienia, wiele luk, HTML w danych oraz dalsze ocenianie są obsłużone bezpiecznie.
- [x] Kompilacja, testy widoku, integracji i design systemu przechodzą.

## Otwarte pytania
Brak.
