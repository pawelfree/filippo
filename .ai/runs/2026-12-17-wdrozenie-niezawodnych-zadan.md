# Wdrożenie niezawodnych zadań w tle

Data: 2026-12-17
Status: zakończony z ograniczeniami weryfikacji
Cel: wdrożyć wspólny mechanizm zadań w tle oraz przygotować konfigurację GitHub i GCP.
Specyfikacja: [niezawodne zadania w tle](../specs/2026-12-17-niezawodne-zadania-w-tle.md).
Działania: dodano outbox, migracje, publikację Cloud Tasks, prywatny worker, dzierżawy, odzyskiwanie i okresowy skan. Przeniesiono znaczenia, zdjęcia, generowanie ćwiczeń oraz automatyczną weryfikację ćwiczeń na trwały mechanizm; lokalny tryb pozostaje dostępny bez GCP. Weryfikacja ma stan i zatrzymanie po kroku, a spóźniony wykonawca nie może zapisać wyniku. Dodano konfigurację GitHub Actions i skryptów wdrożenia oraz [instrukcję GCP i GitHub](../../docs/zadania-w-tle-gcp.md). Użytkownik potwierdził brak zadań w toku; stan należy ponownie sprawdzić przed przełączeniem.
Kontrole: `npm run build`, pełny `npm test` (237 testów), testy ukierunkowane obejmujące transakcyjny outbox, duplikaty, utracone dostarczenie, wznowienie OpenAI, wygaśnięcie dzierżawy, weryfikację i skrypty wdrożenia; testy z bazą na odizolowanej gałęzi Neon. `git diff --check` bez błędów.
Decyzje: obrazy nie są zapisywane przez aplikację; błąd zdjęcia nie prosi o ponowne przesłanie. Wywołania weryfikacji, których wyniku nie można ustalić po awarii, kończą się błędem bez automatycznego ponowienia. `Retry-After` jest uwzględniane podczas pobierania wyników.
Ograniczenia: GCP, IAM, Scheduler, Cloud Tasks, wdrożenie i rzeczywiste wywołania OpenAI nie były wykonywane; dostępność i skalowanie do zera wymagają testu na odizolowanym środowisku chmurowym. Nie zweryfikowano wyglądu w rzeczywistej przeglądarce. Nie wykonano migracji produkcyjnej ani wdrożenia. Specyfikacja pozostaje aktywna do wykonania tych kontroli.
