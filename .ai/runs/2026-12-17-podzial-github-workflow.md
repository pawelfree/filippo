# Podział GitHub workflow

Data: 2026-12-17
Status: zakończony

Cel: rozdzielić testy, budowanie obrazu, migrację i wdrożenie na osobne zadania, zachowując kolejność i właściwy obraz przy ponowieniu. [Specyfikacja](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).

Ustalenia: obecne zadanie deploy buduje obraz, uruchamia migrację i wdraża usługę. Identyfikator obrazu zawiera numer próby, więc musi pochodzić z wyniku zadania budowy również po ponowieniu późniejszych zadań.

Działania: wydzielono zadania test, build, migrate i deploy; utrzymano kolejkę workflow. Migracja działa bez uwierzytelniania do GCP. Build zapisuje identyfikator obrazu jako wynik zadania, a deploy wykorzystuje ten wynik również przy ponowieniu.

Kontrole: 10 testów workflow i skryptów wdrożenia przeszło, w tym uruchomienie skryptu budowy i wdrożenia z atrapami Docker i gcloud oraz ponowienie z innym numerem próby. Przetworzono YAML i zweryfikowano zależności, uprawnienia, konfigurację i sekrety.

Wynik: podział gotowy lokalnie. Workflow nie uruchamiano w GitHub Actions ani nie wdrażano do GCP.
