# Optymalizacja FSRS

Status: implemented
Zakończono: 2026-12-28 — kryteria spełnione; przeniesiono do implemented.
Utworzono: 2026-12-28

## Problem
Wagi FSRS są nieczytelne, a aplikacja nie pozwala dopasować ich do historii nauki i ocenić wyniku.

## Zamierzone zachowanie i zakres
W konfiguracji FSRS użytkownik uruchamia analizę historii i otrzymuje czytelne porównanie jakości predykcji, informację o ilości danych i ich ograniczeniach. Może jawnie zastosować zaproponowane wagi, zachowując pozostałe ustawienia. Istniejące terminy i historia nie są przeliczane.

## Kryteria akceptacji
- [x] Analiza wykorzystuje historię i optymalizator zgodny z FSRS-7, bez zapisu zmian.
- [x] Wynik porównuje istniejące i proponowane wagi na danych niewykorzystanych w ich dopasowaniu i jasno opisuje ograniczenia.
- [x] Jawne zastosowanie zachowuje pozostałe ustawienia, odrzuca nieaktualną propozycję i nie zmienia historii ani terminów.
- [x] Brak danych, błąd oraz czas oczekiwania są czytelne w panelu; interfejs korzysta z GOV.UK.
- [x] Sprawdzone są istotne scenariusze i build oraz design-system.

## Otwarte pytania
Brak. Jeśli nie da się wiarygodnie porównać parametrów lub uruchomić zgodnego optymalizatora, pokazać ograniczenie zamiast sugerować poprawę.

Powiązane: [integracja FSRS](2026-10-26-fsrs-integration.md), [dziennik](../../runs/2026-12-28-optymalizacja-fsrs.md).
