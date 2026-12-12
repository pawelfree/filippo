# Naprawa testów modelu OpenAI w CI

- Data: 2026-12-12
- Status: zakończono lokalnie
- Cel: uruchomić testy generatorów w GitHub Actions bez zależności od lokalnego `.env` ani produkcyjnego modelu OpenAI.
- Powiązanie: [Model OpenAI z konfiguracji środowiska](2026-12-12-model-openai-z-env.md).
- Przyczyna: po usunięciu domyślnego modelu z kodu testy korzystające z atrap OpenAI nie otrzymywały wymaganej zmiennej `OPENAI_MODEL` w CI.
- Runner testowy przekazuje w procesie testowym fikcyjne nazwy modeli dla obu generatorów, niezależnie od ustawień produkcyjnych; brak domyślnego modelu w aplikacji pozostaje bez zmian.
- Dodano test uruchamiający runner z pustą konfiguracją modeli oraz z rzeczywistymi ustawieniami zastąpionymi danymi testowymi; przed poprawką ujawniał odziedziczenie modelu produkcyjnego, po poprawce przechodzi.
- W osobnej kopii bez `.env` i `.env.test.local` uruchomiono pełne `npm test` na gałęzi testowej Neon: 189/189 testów przeszło, w tym 11 zgłoszonych błędów.
- Weryfikacja obejmuje oba przypadki: brak modelu w środowisku testów oraz obecność nazw produkcyjnych; wartości w aplikacji ani `.env` nie zostały zmienione. Zmiany nie zostały wysłane do GitHub.
