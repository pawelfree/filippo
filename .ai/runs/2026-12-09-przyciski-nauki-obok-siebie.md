# Przyciski nauki obok siebie

Data: 2026-12-09
Status: zakończono

Cel: usunąć zbędny nagłówek i umieścić akcje nauki obok siebie.
Powiązana specyfikacja: [FSRS bez utrwaleń sesji](../specs/implemented/2026-12-09-fsrs-bez-utrwalen-sesji.md).
Działania: przeniesiono oba przyciski do istniejącego elastycznego układu korzystającego z tokenów GOV.UK; zachowano typy przycisków i logikę aktywacji.
Kontrole: testy ekranu cloze 20/20 oraz `git diff --check`.
Wynik: przyciski są obok siebie, z zawijaniem na wąskim ekranie.
