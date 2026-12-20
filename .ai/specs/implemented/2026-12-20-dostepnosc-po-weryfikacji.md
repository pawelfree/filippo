# Dostępność ćwiczeń po weryfikacji

Status: implemented. Utworzono: 2026-12-20. Ukończono: 2026-12-20; przeniesiono po spełnieniu kryteriów i testach.

Aktualizacja 2026-12-20: wyjątek dla aktywnych przydziałów wycofano w [kolejnej specyfikacji](2026-12-20-weryfikacja-istniejacych-przydzialow.md).

## Problem i oczekiwane działanie

Ćwiczenia są dostępne do nauki przed oceną jakości. Do nauki powinny trafiać dopiero ćwiczenia zaakceptowane automatycznie lub ręcznie, dla aktualnej treści i znaczenia. Niesprawdzone, problematyczne i niepewne ćwiczenia czekają na weryfikację lub decyzję użytkownika.

## Zakres i kryteria

- [x] Wybór, liczniki i nowe przydziały nauki uwzględniają wyłącznie zaakceptowane ćwiczenia; bieżące aktywne ćwiczenie nie zostaje przerwane w trakcie rozwiązywania.
- [x] Generowanie i weryfikacja pozostają możliwe dla ćwiczeń oczekujących na ocenę, bez powielania generowania i zakleszczenia kolejek.
- [x] Zmiana treści lub znaczenia unieważnia ocenę; ręczna akceptacja i poprawienie odblokowują ćwiczenie.
- [x] Testy obejmują wybór, odrzucenie i akceptację, wcześniejsze przydziały oraz współpracę z generowaniem.

## Otwarte pytania

Brak. Zasada dotyczy także wcześniej wygenerowanych ćwiczeń, które nie mają aktualnej akceptacji.

Powiązana [automatyczna weryfikacja](../2026-12-18-automatyczna-weryfikacja-po-generowaniu.md), [dziennik](../../runs/2026-12-20-dostepnosc-po-weryfikacji.md).
