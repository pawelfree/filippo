# Automatyczne wdrażanie po pushu

- Data: 2026-12-11
- Status: zakończono lokalne przygotowanie; konfiguracja i weryfikacja GCP pozostają do wykonania.
- Cel: po pushu na main uruchomić testy i wdrożyć do GCP automatycznie.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Działania: dodano workflow GitHub Actions z kolejką uruchomień, uwierzytelnianiem OIDC/WIF i testami Neon w GitHub. Po powodzeniu testów uruchamiany jest Cloud Build: kontrola baz, obraz, migracja i prywatna usługa Cloud Run z IAP. Zaktualizowano dokumentację i konfigurację źródeł oraz zabezpieczono tymczasowy plik uwierzytelnienia.
- Kontrole: `npm run build` pomyślnie, pełny zestaw Neon 162/162; najnowsze testy workflow i skryptów wdrożenia 5/5; YAML poprawny. Zweryfikowano test Neon bez bezpośredniego adresu bazy aplikacji. `gh` potwierdził repozytorium i brak zmiennych GCP w jego ustawieniach.
- Decyzje: uruchomienia `main` czekają w kolejce; dane uwierzytelnienia do GCP są krótkotrwałe, dane baz pobierane z Secret Managera. Zmiany nie zostały automatycznie zapisane do Git ani wypchnięte, ponieważ w repozytorium istnieją liczne niezależne zmiany.
- Ograniczenia: GCP, WIF, konta usług, sekrety i zmienne GitHub nie zostały skonfigurowane; brak `gcloud`. Nie przeprowadzono rzeczywistego wdrożenia ani nie zweryfikowano dostępu IAP. Zadania w tle nie są jeszcze dostosowane do restartów Cloud Run.
- Wynik: workflow i dokumentacja przygotowane lokalnie; specyfikacja pozostaje aktywna do sprawdzenia działania po konfiguracji w GCP i GitHub.
