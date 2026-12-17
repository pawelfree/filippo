# Słowa ze zdjęć

Status: active
Created: 2026-12-17

## Problem i zachowanie
Użytkownik chce dodać do procesu generowania znaczeń słowa z list i podkreśleń na zdjęciach, także polskie. Aplikacja sama rozpoznaje rodzaj zdjęcia, przekazuje rozpoznane pozycje do sprawdzenia bazy i zleca generowanie dla brakujących; nieznane lub nieczytelne fragmenty nie zatrzymują pozostałych.

## Zakres
Wiele zdjęć, osobne rozpoznanie każdego, skill w `.ai/docs/`, pomijanie polskich tłumaczeń w parach polsko-włoskich przy uwzględnieniu samodzielnych polskich pozycji jako włoskich odpowiedników, rozpoznawanie włoskich odpowiedników polskich wejść w tym samym wywołaniu AI, deduplikacja oraz istniejące sprawdzenie i kolejka generowania. Istniejący przegląd propozycji pozostaje bez zmian.

## Kryteria akceptacji
- [x] Zdjęcia są rozpoznawane osobno bez wyboru rodzaju zawartości.
- [x] Rozpoznane pozycje są przetwarzane bez decyzji; nieczytelne fragmenty nie zatrzymują pozostałych.
- [x] W parach tłumaczeń rozpoznawany jest tylko włoski odpowiednik; wątpliwe fragmenty nie blokują pozostałych.
- [x] Samodzielne polskie pozycje otrzymują włoskie odpowiedniki w tym samym wywołaniu rozpoznawania; wynik nie wymaga dodatkowego zatwierdzenia.
- [x] Brakujące pozycje są sprawdzane i zlecane istniejącej kolejce, istniejące hasła są pomijane.
- [x] Włoskie pozycje trafiają bezpośrednio do sprawdzenia bazy bez zbędnego przygotowania odpowiedników.
- [x] Skill usuwa początkowe włoskie rodzajniki przy rzeczownikach.
- [ ] Weryfikacja obejmuje interfejs i integrację oraz design system.

## Pytania otwarte
Brak. Dopasowanie zapisów nie dowodzi równoważności znaczeń; istniejący proces propozycji nadal kontroluje znaczenia.

Powiązany [dziennik](../runs/2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

Kontrola interfejsu w przeglądarce i próba na rzeczywistych zdjęciach pozostają otwarte. Sprawdzenie bazy dopasowuje dokładny znormalizowany włoski zapis, a nie wszystkie formy lub znaczenia.
