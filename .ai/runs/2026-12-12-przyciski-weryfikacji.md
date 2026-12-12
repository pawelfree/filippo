# Układ przycisków weryfikacji

- Data: 2026-12-12
- Status: zakończony
- Cel: wyrównać rozmiary przycisków decyzji przy każdym ćwiczeniu i wyjaśnić działanie poprawy AI.
- Powiązanie: [Trwałe weryfikacje](../specs/implemented/2026-12-12-trwale-weryfikacje.md).
- Przyciski umieszczono w siatce o równych wierszach, pełnej szerokości i odstępach GOV.UK. Przekazano wyjaśnienie: po ocenie pozytywnej ćwiczenie przenosi się do listy poprawionych, w przeciwnym razie pozostaje na liście uwag.
- Kompilacja, testy interfejsu (2/2), kontrola tokenów GOV.UK i budowa obrazu przeszły. Nowe pliki udostępniono w działającym kontenerze bez restartu, a serwowanie ich potwierdzono.
- Wizualna inspekcja była niedostępna, ponieważ host narzędzia przeglądarki nie odpowiadał.
