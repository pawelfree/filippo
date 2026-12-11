# Wyrażenia wielowyrazowe i włoskie akcenty

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — przekształcenie odpowiedzi i przyciski znaków sprawdzone testami.

## Problem i zachowanie

Odpowiedź generatora może zawierać kilka słów w jednej luce, chociaż zapis ćwiczenia wymaga osobnej luki na każde słowo. W nauce użytkownik potrzebuje łatwego wpisywania włoskich znaków z akcentami.

## Kryteria akceptacji

- [x] Wielowyrazowy fragment można bezpiecznie podzielić na indywidualne luki, zachowując tekst zdania i klucz; wynik przechodzi pełną dotychczasową walidację, a niejednoznaczne dane są odrzucane.
- [x] Sąsiadujące luki są wyświetlane i oceniane jako jedno pole zgodnie z obecnym zachowaniem.
- [x] Podczas wpisywania dostępne są przyciski włoskich liter z akcentem, działające także klawiaturą i zgodnie z mechanizmem oceny i obsługi wielu luk.
- [x] Przyciski znaków znajdują się w domyślnie zamkniętym panelu „Włoskie znaki”, który można rozwinąć w trakcie wpisywania. Dodano 10.12.2026.
- [x] Pole przyjmuje również zastępowanie litery jej wariantem z akcentem i kompozycję tekstu; prawidłowe wybranie akcentu nie liczy tymczasowej litery jako pomyłki, a wcześniejsze i rzeczywiste błędy są zachowane. Dodano 10.12.2026.
- [x] Testy sprawdzają poprawne przekształcenie, niejednoznaczne dane, wprowadzanie i ocenianie oraz nie modyfikują prawdziwej bazy.

## Otwarte pytania

Brak.
