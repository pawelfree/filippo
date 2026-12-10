# Nauka znaczeń z gotowymi ćwiczeniami

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — dostępność odpowiada poprawnym zapisanym ćwiczeniom.

## Problem i zachowanie
Licznik i wybór nauki obejmują znaczenia bez gotowego ćwiczenia, przez co nauka czeka na generowanie. Liczniki na ekranach nauki i ich wybór mają uwzględniać tylko znaczenia mające co najmniej jedno poprawne ćwiczenie. Dotyczy to nowych znaczeń i należnych powtórek. Dotychczasowy oczekujący przydział bez gotowego ćwiczenia nie blokuje nauki. Generowanie w tle i historia pozostają bez zmian.

## Kryteria akceptacji
- [x] Liczniki nauki i wybór korzystają z tej samej walidacji gotowości; niepoprawne ćwiczenie nie jest gotowe.
- [x] Brak gotowego ćwiczenia nie powoduje oczekiwania w nauce; gotowe znaczenie może zostać wybrane.
- [x] Po zapisaniu poprawnego ćwiczenia znaczenie automatycznie staje się dostępne.
- [x] Istniejące gotowe przydziały i historia nauki zostają zachowane; testy obejmują stare oczekujące przydziały.

## Otwarte pytania
Brak.
