# Testy parsera JSON

Data: 2026-12-17
Status: zakończony

Cel: zabezpieczyć zapis odpowiedzi przed ponownym pominięciem globalnego parsera JSON. [Poprzednia diagnoza i poprawka](2026-12-17-parser-json.md), [specyfikacja nauki](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Działania: test pełnego przepływu korzysta z tej samej funkcji tworzenia aplikacji co serwer. Dodano scenariusz odrzucenia zachowanej odpowiedzi i jej ponownego zapisu przez rzeczywisty endpoint do odizolowanej bazy. Osobny test HTTP sprawdza poprawne parsowanie JSON i limit zdjęć.

Kontrole: testy HTTP oraz scenariusz odrzucenia i ponownego zapisu tej samej odpowiedzi w odizolowanej bazie przeszły. Pełny zestaw: 214 testów zaliczonych.

Wynik: testy korzystają z konfiguracji produkcyjnego startu; poprawka i testy pozostają lokalne, bez wdrożenia.
