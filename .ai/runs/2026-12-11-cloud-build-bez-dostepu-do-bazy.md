# Cloud Build bez dostępu do danych bazy

- Data: 2026-12-11
- Status: zakończony
- Cel: usunąć kontrolę bazy z Cloud Build i konieczność odczytu sekretu bazy przez konto budujące.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Zmiany: usunięto kontrolę i dostęp do sekretu bazy w Cloud Build oraz przekazywanie skrótu celu migracji. Sprawdzanie hosta migracji i izolacji testów pozostało w GitHub Actions. IAP bez zmian.
- Kontrole: 8 testów konfiguracji i migracji zakończyło się powodzeniem; `git diff --check` bez błędów.
- Ograniczenia: proces nie porównuje adresu bazy aplikacji w GCP z adresem migracji w GitHubie. Uprawnień w GCP nie zmieniano; zmiany są lokalne.
- Wynik: konto Cloud Build nie wymaga odczytu sekretów bazy ani OpenAI.
