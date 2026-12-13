# Nauka wyłącznie według FSRS

Status: implemented
Implemented: 2026-12-09 — mechanizm FSRS, rotacja ćwiczeń oraz pojedyncza obserwacja gramatyczna; testy 94/94.
Updated: 2026-12-09 — użytkownik potwierdził, że dawnych sesji nie ma; usunięto ścieżki zgodności z ich formatem.
Updated: 2026-12-09 — po rozpoczęciu od powtórek przejście do nowych znaczeń wymaga potwierdzenia; rozpoczęcie od nowych nie wymaga pytania.
Updated: 2026-12-13 — zasady zmiany trybu zastąpiono przez [świadomą zmianę trybu](2026-12-13-swiadoma-zmiana-trybu-nauki.md).
Updated: 2026-12-10 — po wyczerpaniu puli używaj zapisanych ćwiczeń zamiast zlecać nowe; zobacz [korektę](2026-12-10-cloze-wykorzystanie-gotowych-cwiczen.md).
Created: 2026-12-09

## Problem
Niezależna kolejka utrwaleń i sesji nakłada się na harmonogram FSRS i może powodować nadmiarowe powtórki.

## Zachowanie i zakres
FSRS decyduje o terminie każdej powtórki. Każda odpowiedź zapisuje wybraną ocenę FSRS. Przy powrocie tego samego dnia stosuje się ostatnio użyte ćwiczenie znaczenia, w późniejszym dniu inne niewykorzystane ćwiczenie, a po wyczerpaniu puli inne dostępne ćwiczenie. Profil gramatyczny dostaje jedną obserwację na dane ćwiczenie i dzień (pierwsza odpowiedź). Nowe znaczenia można wybierać do nauki; gdy nie ma należnych zadań, interfejs pokazuje dostępność nowych lub następny termin. Techniczne identyfikatory i trwałe zlecenia przygotowania mogą pozostać dla bezpiecznego zapisu i odzyskiwania, ale nie tworzą osobnej kolejki powtórek.

## Kryteria
- [x] Brak samoczynnego dodania utrwalenia po Again; kolejny termin pochodzi wyłącznie z FSRS.
- [x] Każda ocena zapisuje dokładnie jeden przegląd FSRS, także podczas powrotu tego samego dnia.
- [x] To samo ćwiczenie wraca tego samego dnia, inne ćwiczenie w późniejszym dniu.
- [x] Pierwsza odpowiedź na ćwiczenie danego dnia aktualizuje profil, kolejne nie.
- [x] Interfejs nauki nie przedstawia sesji ani utrwaleń jako odrębnego mechanizmu; dostępna jest ciągła nauka i komunikat o kolejnej powtórce.
- [x] Bieżące przydziały i niezapisane odpowiedzi obsłużone bez utraty danych lub podwójnego zapisu.
- [x] Testy integracyjne obejmują całą ścieżkę, wznowienie, granicę dnia i idempotencję.

## Pytania
Brak blokujących: dzień oznacza obowiązujący w systemie dzień Warszawy.
