# Spójny tryb sesji ćwiczeń

Status: implemented
Implemented: 2026-12-21 — rozdzielono kontynuację trybów i uproszczono ekran; sprawdzono build oraz testy interfejsu i design systemu.
Created: 2026-12-21
Updated: 2026-12-21 — zakończenie pojedynczego przydziału nie pokazuje końca nauki przed sprawdzeniem kolejki; zobacz [poprawkę](../../runs/2026-12-21-przedwczesny-koniec-nauki.md).
Updated: 2026-12-21 — po wyczerpaniu powtórek następuje powrót na stronę główną bez osobnego ekranu zakończenia; zobacz [przebieg](../../runs/2026-12-21-powrot-po-powtorkach.md).

## Problem
Ekran ćwiczeń ponownie proponuje wybór pomiędzy nowymi znaczeniami i powtórkami, mimo że użytkownik wybrał tryb na ekranie nauki. Pokazuje również liczniki obu trybów i przedwcześnie udostępnia kopiowanie.

## Zamierzone zachowanie i zakres
Sesja kontynuuje wyłącznie wybrany tryb, również po zapisie i wznowieniu. Po wyczerpaniu powtórek aplikacja automatycznie wraca na stronę główną; po wyczerpaniu nowych znaczeń pokazuje zakończenie i powrót do nauki. Ekran ćwiczenia nie pokazuje liczników innych trybów ani technicznego opisu FSRS. Kopiowanie zdania i wyrażenia jest dostępne po pokazaniu rozwiązania. Zachować bezpieczeństwo ponawianych odpowiedzi i wznowienia.

## Kryteria akceptacji
- [x] Nowe znaczenia i powtórki kontynuują swój tryb bez pytań o zmianę.
- [x] Wyczerpanie trybu kończy sesję bez uruchomienia drugiego; odświeżanie i zmiana dostępności nie przełączają trybu.
- [x] Ekran pokazuje tylko informacje potrzebne w bieżącym ćwiczeniu, a kopiowanie po ujawnieniu rozwiązania.
- [x] Testy i kompilacja potwierdzają oba tryby, ponowienie i interfejs.

## Pytania
Brak.

Powiązane: [wcześniejsza specyfikacja](2026-12-13-swiadoma-zmiana-trybu-nauki.md), [przebieg](../../runs/2026-12-21-tryb-sesji-cwiczen.md).
