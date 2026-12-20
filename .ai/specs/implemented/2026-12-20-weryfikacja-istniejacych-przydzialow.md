# Weryfikacja istniejących przydziałów

Status: implemented. Utworzono i ukończono: 2026-12-20. Przeniesiono po spełnieniu kryteriów i testach.

## Problem i zachowanie

Dotychczasowy wyjątek pozwalał dokończyć przydział utworzony przed wdrożeniem wymagania weryfikacji. Użytkownik potwierdził, że wszystkie istniejące gotowe przydziały mają aktualną akceptację. Usunąć wyjątek: każdy przydział wymaga aktualnej akceptacji przed pokazaniem i przyjęciem odpowiedzi. Odrzucone lub nieaktualne ćwiczenie musi dać się poprawić i ponownie zweryfikować bez zakleszczenia przez stary przydział.

## Zakres i kryteria

- [x] Istniejący przydział bez aktualnej akceptacji nie pokazuje ćwiczenia i nie przyjmuje nowej odpowiedzi; ponowienia już zapisanych odpowiedzi pozostają idempotentne.
- [x] Aktualnie zaakceptowane przydziały działają jak wcześniej; ćwiczenie problematyczne można poprawić mimo starego przydziału.
- [x] Testy obejmują istniejący przydział, zmianę treści, decyzję weryfikacji oraz poprawę bez zakleszczenia.

Otwarte pytania: brak. [Dziennik](../../runs/2026-12-20-bez-wyjatku-weryfikacji.md); [wcześniejsza zmiana](2026-12-20-dostepnosc-po-weryfikacji.md).
