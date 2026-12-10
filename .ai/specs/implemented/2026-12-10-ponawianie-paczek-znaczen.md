# Jedno ponowienie paczki generowania znaczeń

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10

## Problem
Po ponowieniu nieudanej paczki nadal można ponawiać starszą próbę, co pozwala uruchomić kilka równoległych zleceń tej samej paczki. Tożsamości paczek nie można ustalić wyłącznie po takich samych słowach.

## Zachowanie i zakres
Ponowienie tworzy powiązaną nową próbę. Starsza próba z istniejącym ponowieniem nie ma już przycisku ponowienia i serwer odrzuca jego powtórne uruchomienie. Jeśli najnowsza próba zakończy się błędem, można ponowić wyłącznie ją. Niezależne paczki z takimi samymi słowami pozostają niezależne. Stan i historia każdej próby zostają zachowane; starsze rekordy bez potwierdzonego powiązania nie są automatycznie łączone na podstawie samych słów.

## Kryteria akceptacji
- [x] Ponowienie jest zapisane jako następca konkretnej próby i po odświeżeniu pozostaje rozpoznawalne.
- [x] Starszego zadania nie można ponowić w interfejsie ani przez API, także przy równoległych żądaniach.
- [x] Ostatnią nieudaną próbę można ponowić; odrębne zadania z identycznym tekstem nie są łączone.
- [x] Migracja zachowuje istniejące rekordy i propozycje, a testy obejmują całą ścieżkę.

## Otwarte pytania
Brak. Istniejące powiązania bez jawnego dowodu nie mogą być wywnioskowane wyłącznie z zawartości.
