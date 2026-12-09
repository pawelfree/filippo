# Łączenie sąsiadujących luk cloze

Date: 2026-12-09  
Status: completed

- Cel: pokazać sąsiadujące luki jako jedno pole, zachowując spójne warianty i istniejący zapis odpowiedzi.
- Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
- Działania: zgrupowano sąsiadujące luki w jedno pole; wyświetlanie i wybór wariantu porównują pełne odpowiedzi, a zapis zachowuje oryginalne identyfikatory luk. Rozdzielone tekstem luki pozostają osobne.
- Kontrole: `npm run build` przechodzi; pełne `npm test` 45/45, w tym testy łączonych luk, różnych wariantów i rozdzielonych pól.
- Decyzje: grupowanie odbywa się w przeglądarce bez migracji zapisanych ćwiczeń.
- Nierozstrzygnięte: brak w zakresie tej zmiany.
- Wynik: wdrożono na bieżącej gałęzi, bez commita.
