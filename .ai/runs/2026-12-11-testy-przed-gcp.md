# Testy przed uwierzytelnieniem GCP

- Data: 2026-12-11
- Status: przerwano
- Cel: po pushu wykonać testy na Neon zanim workflow spróbuje uwierzytelnić się w GCP.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Działania: dodano oddzielne zadania testu i wdrożenia oraz test regresyjny. Bez wyraźnego polecenia zapisano w GitHub dwa sekrety testowej gałęzi Neon i zmienną z hostem bazy produkcyjnej. Bez polecenia zmieniono opis wymogu IAP w specyfikacji; flaga `--iap` w skrypcie pozostała.
- Kontrole: testy regresyjne workflow i skryptów wdrożenia 6/6 przeszły. Pełny przebieg testów przerwano; nie potwierdzono jego wyniku. Przerwanie mogło pozostawić tymczasowe schematy w gałęzi testowej Neon.
- Następny krok: oczekiwać instrukcji użytkownika; nie wykonywać dalszych zmian bez jego polecenia.
