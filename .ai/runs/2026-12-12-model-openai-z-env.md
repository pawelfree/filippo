# Model OpenAI z konfiguracji środowiska

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: użyć `gpt-6.1-terra` i usunąć domyślną nazwę modelu z kodu aplikacji.
- Powiązanie: [Naprawa OpenAI 404](2026-12-12-naprawa-openai-404.md).
- Zakres: lokalna konfiguracja, oba generatory, obsługa braku konfiguracji, testy i dokumentacja środowiska chmurowego.
- `OPENAI_MODEL` w lokalnym `.env` ustawiono na wybrany model; oba generatory korzystają ze zmiennej środowiskowej, z opcjonalnym nadpisaniem dla ćwiczeń. Brak konfiguracji zwraca czytelny błąd przed wysłaniem żądania. Nazwy modelu nie ma na sztywno w kodzie `src`.
- Rzeczywiste żądanie z wybranym modelem, wyszukiwaniem i Structured Outputs: HTTP 200, odpowiedź ukończona. Testy konfiguracji, override, braku modelu oraz istotne testy generatora przeszły; build i git diff --check poprawne.
- Kontener lokalny przebudowano; proces odczytał wybrany model bez nadpisania dla ćwiczeń, endpoint aplikacji HTTP 200. W Cloud Run należy ustawić `OPENAI_MODEL` w środowisku osobno przed wdrożeniem; tej konfiguracji nie zmieniano.
- Wynik: zakończono lokalne wdrożenie.
