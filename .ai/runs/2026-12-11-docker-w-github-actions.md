# Budowanie obrazu w GitHub Actions

- Data: 2026-12-11
- Status: zakończony
- Cel: budować obraz Docker w GitHub Actions i wdrażać go do Cloud Run bez Cloud Build i bucketa źródeł.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Zmiany: GitHub Actions buduje i publikuje obraz, po czym wykonuje migrację i wdraża go do Cloud Run. Usunięto Cloud Build i konfigurację przesyłania źródeł; IAP pozostaje w skrypcie.
- Kontrole: 8 testów workflow i wdrożenia przeszło; `git diff --check` bez błędów.
- Ograniczenia: budowanie obrazu nie zostało sprawdzone lokalnie — użytkownik przerwał prośbę o dostęp do Dockera i zapowiedział samodzielną weryfikację. Nie wykonano wdrożenia GCP ani nie opublikowano zmian.
- Wynik: konfiguracja jest przygotowana lokalnie do budowania przez GitHub Actions, lecz nie została sprawdzona w rzeczywistym uruchomieniu.
