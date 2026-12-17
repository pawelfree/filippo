# Ćwiczenia wyłącznie słownikowe

- Status: implemented
- Utworzono: 2026-12-17
- Powiązanie: [ocena gramatyki cloze](2026-12-09-single-answer-grammar-profile.md).

## Problem
Wymóg, by każde ćwiczenie bezpośrednio sprawdzało gramatykę, uniemożliwia ćwiczenie niektórych słów i wyrażeń; fikcyjny cel zanieczyszczałby profil gramatyczny.

## Zachowanie i zakres
Generator może przygotować ćwiczenie słownikowe bez celu gramatycznego. Odpowiedź aktualizuje powtórki FSRS znaczenia, ale nie tworzy obserwacji gramatycznej. Istniejące ćwiczenia gramatyczne i ich ocena pozostają bez zmian. Walidacja, transport AI, zapisywanie i obsługa weryfikacji muszą rozpoznawać oba rodzaje.

## Kryteria akceptacji
- [x] Instrukcja pozwala na naturalne ćwiczenia słownikowe dla dowolnych znaczeń bez wymyślania celu gramatycznego.
- [x] Format i walidacja dopuszczają brak celu wyłącznie bez obserwacji gramatycznych, zachowując istniejące ćwiczenia.
- [x] Odpowiedź na ćwiczenie słownikowe zapisuje FSRS i nie zmienia profilu gramatycznego; ponowienia są bezpieczne.
- [x] Testy sprawdzają generowanie, walidację, zapis odpowiedzi, powtórzenia i istniejącą ocenę gramatyki.

## Otwarte pytania
Brak.

Zakończono 2026-12-17: kryteria spełniono i zweryfikowano testami, w tym na izolowanej bazie Neon.
