# Wspólny ekran nauki

Status: implemented  
Utworzono: 2026-12-21  
Ukończono: 2026-12-21 — kryteria spełnione; ręczny podgląd niedostępny z powodu błędu hosta przeglądarki.

## Problem i zachowanie

Ekrany Dzisiaj i Nauka dublują liczniki i dzielą informacje potrzebne do rozpoczęcia nauki. Strona główna Nauka pokazuje dwa rodzaje nauki, liczniki i przyciski oraz dzienną paczkę i serie. Przyciski wznawiają odpowiadające im niedokończone ćwiczenie lub rozpoczynają wybrany rodzaj nauki. Nie wyświetla się osobnego komunikatu o sesji.

Informacja o liczbie znaczeń czekających na ćwiczenia trafia do Administracja → Raporty. Gdy brak dostępnych ćwiczeń uniemożliwia naukę, ekran nauki wyjaśnia sytuację i prowadzi do raportów. Postęp i błędy bieżącego przygotowania pozostają przy ćwiczeniu.

## Zakres i kryteria

- [x] Główne menu ma jedną pozycję Nauka prowadzącą do strony głównej; ćwiczenie jest osobnym widokiem.
- [x] Liczniki i przyciski powtórek i nowych znaczeń, paczka, serie, stany puste i błędy są czytelne; paczka nie ogranicza nauki.
- [x] Wybrany rodzaj wznawia właściwą odpowiedź; zmiana rodzaju nie niszczy innego szkicu ani nie wysyła go pod innym identyfikatorem.
- [x] Raport pokazuje liczbę oczekujących znaczeń i błąd odczytu; brak ćwiczeń można wyjaśnić z ekranu nauki.
- [x] Testy i build design systemu przechodzą; widok sprawdzono w przeglądarce, jeśli jest dostępna.

## Otwarte pytania

Brak. Powiązane: [dotychczasowy ekran](../2026-12-09-ekran-dzisiaj-nawigacja.md), [paczka](2026-12-20-nauka-po-dziennym-celu.md), [przebieg](../../runs/2026-12-21-wspolny-ekran-nauki.md).
