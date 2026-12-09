# Specyfikacja przepływu i architektury aplikacji

Date: 2026-12-09
Status: in progress

- Cel: zaprojektować główny przepływ, strukturę użytkową i architekturę modułową oraz otworzyć PR ze specyfikacją.
- Specyfikacja: [aplikacja nauki](../specs/2026-12-09-aplikacja-nauki-architektura.md).
- Działania: przeanalizowano aktualne moduły i kontrakty, zaprojektowano przepływ, obszary użytkownika, warstwy i fazy wdrożenia. Sprawdzono lokalny commit GOV.UK poza zdalnym `main` oraz porównano wzorce Anki i NestJS.
- Kontrole: brak otwartego PR dla tego zadania; niezależny przegląd zakresu doprowadził do doprecyzowania konfliktów sesji, oczekujących odpowiedzi, pustych stanów i przerwanego generowania. Dokumentacja wskazuje kryteria akceptacji i zachowanie danych.
- Decyzje: specyfikacja jest dokumentacyjna; lokalnego commita GOV.UK nie dołącza się do PR. Domyślne decyzje przedstawiono w specyfikacji. Makiety i zrzuty pominięto, ponieważ w worktree nie ma deskryptora `.ai/qa/test-env.json`.
- Nierozstrzygnięte: wygląd i szczegóły odczytu aktywnej sesji wymagają dalszych specyfikacji etapów; brak dowodów z użytkownikami i rzeczywistych wywołań AI.
- Następny krok: opublikować dokumentacyjny PR i odnotować jego wynik.
