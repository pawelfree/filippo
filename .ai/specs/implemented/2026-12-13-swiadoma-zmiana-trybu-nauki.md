# Świadoma zmiana trybu nauki

Status: implemented
Created: 2026-12-13
Implemented: 2026-12-13 — tryby są rozdzielone, zmiana wymaga zgody, a przejścia i wznowienie sprawdzono testami.

Updated: 2026-12-21 — pytania o zmianę trybu zastąpiono zakończeniem wybranego trybu i powrotem do nauki; zobacz [nową specyfikację](2026-12-21-tryb-sesji-cwiczen.md).

## Problem
Kolejka automatycznie miesza nowe znaczenia i powtórki, a rozpoczęcie powtórek może przydzielić nowe znaczenie bez zgody.

## Zachowanie i zakres
Wybrany tryb nowych znaczeń lub powtórek trwa po odświeżeniu. Przy każdej zmianie trybu po zakończeniu bieżącego ćwiczenia potrzebna jest zgoda. W trybie nowych zapytaj o powtórki, gdy są należne; odmowa pozwala kontynuować nowe. W trybie powtórek po ich wyczerpaniu zapytaj o nowe. Oczekiwanie nie zmienia trybu bez zgody. Zachowaj bezpieczeństwo zapisów i wznawianie ćwiczeń.

## Kryteria
- [x] Każdy przydział odpowiada wybranemu lub potwierdzonemu trybowi, również przy zmianie dostępności.
- [x] Zmiana w obu kierunkach wymaga zgody, odmowa nie przełącza trybu.
- [x] Tryb i oczekiwana decyzja działają po odświeżeniu i przy ponowieniu odpowiedzi.
- [x] Testy obejmują oba kierunki, odmowę, odświeżenie i brak powtórki przy starcie.

## Pytania
Brak.

Powiązane: [FSRS](2026-12-09-fsrs-bez-utrwalen-sesji.md), [dziennik](../../runs/2026-12-13-swiadoma-zmiana-trybu.md).
