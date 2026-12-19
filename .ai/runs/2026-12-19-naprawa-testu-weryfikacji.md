# Naprawa testu weryfikacji

Data: 2026-12-19. Status: zakończono.
Cel: usunąć błąd testu CI po zmianie identyfikatorów ocen. Powiązana [specyfikacja](../specs/2026-12-18-automatyczna-weryfikacja-po-generowaniu.md).

Przyczyna: atrapa odpowiedzi w teście zwracała dawny tekstowy identyfikator, choć nowe żądania używają numerów pozycji. Poprawiono atrapę i dodano asercje numeru żądania oraz odwzorowanego identyfikatora wyniku. Nie zmieniano logiki produkcyjnej ani zgodności ze wznowieniami.

Kontrole: `node scripts/run-tests.cjs tests/exercise-verification.test.ts` najpierw odtworzył zgłoszony błąd, następnie przeszedł (2/2). Pełny `npm test` przeszedł (251/251), wraz z generowaniem klienta Prisma i kompilacją zasobów. Brak nierozwiązanych problemów w zakresie tej poprawki.
