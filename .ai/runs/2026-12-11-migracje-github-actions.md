# Migracje w GitHub Actions

- Data: 2026-12-11
- Status: zakończony
- Cel: wykonywać migracje produkcyjnej bazy w GitHub Actions po testach, przed wdrożeniem GCP.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Zmiany: GitHub Actions po testach i kompilacji pobiera adres migracyjny z GitHub Secrets, sprawdza host i wykonuje migrację przed Cloud Build. Usunięto zadanie migracyjne Cloud Run; nie zmieniono IAP.
- Kontrole: `node --import tsx --test tests/github-deploy-workflow.test.ts tests/gcp-deploy.test.ts` — 8 testów zakończonych powodzeniem; `git diff --check` — bez błędów.
- Ograniczenia: brak rzeczywistego uruchomienia w GCP; sekret migracji trzeba ustawić w GitHubie. Zmiany wymagają publikacji w GitHubie. Przed migracją sprawdzany jest host, nie zgodność nazwy bazy z sekretem GCP.
- Wynik: migracje uruchamia GitHub Actions, a błąd migracji blokuje wywołanie Cloud Build.
