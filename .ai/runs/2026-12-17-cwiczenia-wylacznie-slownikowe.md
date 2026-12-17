# Ćwiczenia wyłącznie słownikowe

- Data: 2026-12-17
- Status: zakończony
- Cel: dopuścić ćwiczenia bez oceny gramatyki i zachować aktualizację FSRS.
- Specyfikacja: [ćwiczenia wyłącznie słownikowe](../specs/implemented/2026-12-17-cwiczenia-wylacznie-slownikowe.md).
- Działanie: dopuszczono brak celu gramatycznego bez obserwacji w transporcie i schemacie, pominięto zapis obserwacji przy takiej odpowiedzi, uaktualniono instrukcję generatora i poprawiania ćwiczeń.
- Kontrole: `npm run build`; `npm test` — 220 testów, w tym zapis i ponowienie odpowiedzi na odizolowanej bazie Neon; dane OpenAI w testach symulowane.
- Decyzje: istniejące zadania gramatyczne i oceny FSRS zachowują swoje zachowanie; migracja bazy nie jest wymagana.
- Ograniczenia: nie testowano z rzeczywistym OpenAI i nie wdrażano do GCP; nowe generowanie zależy od istniejącego cyklu w tle.
- Wynik: zmiany lokalne są gotowe do wdrożenia.
