# Słowa ze zdjęć

Status: active
Created: 2026-12-17

## Problem i zachowanie
Użytkownik chce dodać do procesu generowania znaczeń słowa z list i podkreśleń na zdjęciach, także polskie. Aplikacja sama rozpoznaje rodzaj zdjęcia, pozwala poprawić niepewne wyniki, sprawdza istniejące hasła i zleca generowanie dla brakujących pozycji.

## Zakres
Wiele zdjęć, osobne rozpoznanie każdego, skill w `.ai/docs/`, decyzja o niepewnych odczytach, pomijanie polskich tłumaczeń w parach polsko-włoskich przy zachowaniu samodzielnych polskich pozycji, przygotowanie włoskich odpowiedników polskich wejść, deduplikacja oraz istniejące sprawdzenie i kolejka generowania. Istniejący przegląd propozycji pozostaje bez zmian.

## Kryteria akceptacji
- [x] Zdjęcia są rozpoznawane osobno bez wyboru rodzaju zawartości.
- [x] Niepewne odczyty wymagają decyzji; błędy nie powodują utraty wyników innych zdjęć.
- [x] W parach tłumaczeń rozpoznawany jest tylko włoski odpowiednik; wątpliwe pary wymagają decyzji.
- [x] Polskie pozycje są przygotowane do istniejącego włoskiego procesu; niepewne odpowiedniki wymagają decyzji.
- [x] Brakujące pozycje są sprawdzane i zlecane istniejącej kolejce, duplikaty są pomijane.
- [ ] Weryfikacja obejmuje interfejs i integrację oraz design system.

## Pytania otwarte
Brak. Dopasowanie zapisów nie dowodzi równoważności znaczeń; istniejący proces propozycji nadal kontroluje znaczenia.

Powiązany [dziennik](../runs/2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

Kontrola interfejsu w przeglądarce i próba na rzeczywistych zdjęciach pozostają otwarte. Sprawdzenie bazy dopasowuje dokładny znormalizowany włoski zapis, a nie wszystkie formy lub znaczenia.
