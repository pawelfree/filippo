# Ustawienia paczki w administracji

Status: implemented. Utworzono i ukończono: 2026-12-20; przeniesiono po spełnieniu kryteriów i testach.

## Problem i oczekiwane działanie

Ustawienie liczby nowych znaczeń znajduje się na stronie głównej i pozwala wpisać więcej niż 50. Formularz ma znajdować się w widoku „Administracja → Ustawienia”, a dozwolona liczba to od 1 do 50. Liczniki i postęp pozostają na stronie Dzisiaj. Zmiana nadal dotyczy następnego dnia.

## Zakres i kryteria

- [x] Formularz ustawień jest dostępny w administracji, ładuje bieżącą wartość, zapisuje ją i sygnalizuje błędy; nie występuje na stronie głównej.
- [x] Przeglądarka, API i baza nie przyjmują liczb powyżej 50 ani poniżej 1. Migracja dostosowuje istniejące ustawienia powyżej 50, bez zmieniania już ustalonej paczki dnia.
- [x] Testy granic, migracji i interfejsu przechodzą; interfejs stosuje design system projektu.

Otwarte pytania: brak. [Wcześniejsza specyfikacja](2026-12-20-dzienna-paczka-nowych-znaczen.md); [dziennik](../../runs/2026-12-20-ustawienia-paczki-limit.md).
