# Cloud Build bez testowych sekretów

- Data: 2026-12-11
- Status: zakończony
- Cel: usunąć wymóg danych dostępowych testowej bazy w GCP, zachowując kontrolę izolacji testów i celu migracji.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Zmiany: Cloud Build otrzymuje wyłącznie produkcyjne adresy; porównuje je z hostem użytym przez kontrolę izolacji w GitHub Actions. Zaktualizowano dokumentację i testy.
- Kontrola: `node --import tsx --test tests/github-deploy-workflow.test.ts tests/gcp-deploy.test.ts` — 7 testów zakończonych powodzeniem.
- Ograniczenia: konfiguracji nie uruchomiono w GCP; zmiana jest lokalna i wymaga publikacji w GitHubie.
- Wynik: testowe dane dostępowe nie są wymagane w Secret Managerze GCP.
