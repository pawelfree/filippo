# Mechanizm wdrażania do GCP

- Data: 2026-12-11
- Status: zakończono lokalne przygotowanie; weryfikacja GCP pozostaje do wykonania.
- Cel: przygotować powtarzalny mechanizm testowania, budowania i wdrażania na Cloud Run.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Działania: dodano konfigurację Cloud Build, skrypt wdrożenia i kontrolę zgodności adresów aplikacji, migracji i testów; IAP jest wymagany. Migrację przeniesiono z uruchamiania obrazu i Compose do zadania wdrożenia. Dodano ograniczający źródło `.gcloudignore` i dokumentację.
- Decyzje: nazwa usługi i środowisko są parametrami; staging nie jest wymagany. Mechanizm nie rozwiązuje jeszcze kwestii zadań w tle. Równoległe wdrożenia tej samej usługi nie są synchronizowane.
- Kontrole: obraz Dockera zbudowano, potwierdzono polecenie startowe bez migracji i poprawną konfigurację Compose; odtworzono lokalny kontener bez uruchomienia migracji i sprawdzono HTTP 200; pełny zestaw Neon 159/159, osobne testy mechanizmu 3/3, sprawdzenie YAML i składni bash pomyślne. Sprawdzono rzeczywiste adresy Neon bez ujawniania ich wartości.
- Ograniczenia: brak `gcloud` i niepodana konfiguracja projektu GCP; nie wykonano Cloud Build, migracji ani wdrożenia w GCP. Nie zweryfikowano IAP ani poleceń gcloud w rzeczywistym środowisku.
- Wynik: lokalny mechanizm jest gotowy do konfiguracji GCP; specyfikacja pozostaje aktywna do sprawdzenia całego przebiegu.
