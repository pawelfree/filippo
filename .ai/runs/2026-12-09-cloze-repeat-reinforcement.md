# Powtarzanie utrwaleń cloze

Date: 2026-12-09  
Status: completed

- Cel: uprościć ocenę utrwalenia do Again i OK; Again ponawia zadanie w tej samej sesji bez kolejnej oceny FSRS.
- Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
- Działania: dodano przyciski Again/OK dla utrwaleń, ponowne dodanie ćwiczenia po Again i utrzymanie licznika oczekujących utrwaleń; zapis FSRS pozostaje bez zmian podczas utrwalenia.
- Kontrole: `npm run build` przechodzi; pełne `npm test` 46/46, w tym ponawiane Again, idempotencja, przywrócenie kolejki, wybór OK i niezmienny stan FSRS.
- Decyzje: OK zapisuje się jako istniejąca wartość Good w historii próby; nie tworzy oceny FSRS. Ekran „Nauka” zachowuje dotychczasowe zasady własnych utrwaleń.
- Nierozstrzygnięte: brak w zakresie tej zmiany.
- Wynik: wdrożono na bieżącej gałęzi, bez commita.
