# Konfiguracja GCP poza GitHub

Data: 2026-12-17
Status: zakończony z ograniczeniami weryfikacji
Cel: pozostawić ustawienia i uprawnienia usług w GCP, bez nowych zmiennych zadań w GitHub Actions.
Specyfikacja: [niezawodne zadania w tle](../specs/2026-12-17-niezawodne-zadania-w-tle.md).
Działania: usunięto nowe zmienne kolejki, kont i modeli z workflow. Skrypt sprawdza istnienie workera oraz aktualizuje tylko obrazy dwóch istniejących usług, zachowując ich konfigurację i IAM w GCP. Opisano pierwsze utworzenie workera z obrazu w Artifact Registry, w tym fakt, że migracja zachodzi przed pierwszym nieudanym etapem deploy. Zaktualizowano specyfikację, README i instrukcję.
Kontrole: 11 testów skryptu GCP i workflow GitHub przeszło, w tym zachowanie przy braku workera, brak modyfikacji konfiguracji oraz ponowienie wdrożenia z pierwotnym obrazem. `git diff --check` bez błędów.
Ograniczenia: GCP nie było modyfikowane ani testowane z rzeczywistym Cloud Run; nie wykonano migracji produkcyjnej ani wdrożenia. Usługi muszą zostać skonfigurowane w GCP przed udanym wdrożeniem. Dodana wcześniej rola Cloud Tasks Viewer konta github-deploy jest teraz zbędna.
