# Polskie odpowiedniki w rozwiązaniu cloze

Status: implemented
Zakończono: 2026-12-30 — kryteria spełnione, specyfikację przeniesiono do implemented.
Utworzono: 2026-12-30

## Problem
Po odpowiedzi uczeń widzi wyrażenie i opis znaczenia, ale nie widzi krótkich polskich odpowiedników zapisanych dla tego znaczenia.

## Zamierzone zachowanie i zakres
Pod „Wyrażenie i znaczenie” ekran oceny pokazuje sekcję „Polskie odpowiedniki” z odpowiednikami przypisanego znaczenia. Gdy ich nie zapisano, sekcja informuje o braku. Przed odsłonięciem rozwiązania sekcja pozostaje ukryta; działa także po wznowieniu ćwiczenia. Nie zmienia oceny ani innych danych.

## Kryteria akceptacji
- [x] Nowy i wznowiony przydział przekazuje odpowiedniki konkretnego znaczenia, także gdy istnieją inne znaczenia tego samego hasła.
- [x] Odpowiedniki pojawiają się pod znaczeniem wyłącznie na ekranie oceny; brak lub błędne dane są bezpiecznie obsłużone.
- [x] Sprawdzone są przepływ widoku, integracja przydziału, build i design system.

## Otwarte pytania
Brak.

Powiązane: [polskie znaczenie w cloze](2026-12-10-podpowiedz-znaczenia-cloze.md), [dziennik](../../runs/2026-12-30-odpowiedniki-cloze.md).
