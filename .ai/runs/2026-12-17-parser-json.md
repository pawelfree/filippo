# Parser JSON i zapis odpowiedzi

Data: 2026-12-17
Status: zakończony

Cel: naprawić odrzucanie poprawnych odpowiedzi po dodaniu obsługi zdjęć. [Specyfikacja nauki](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Dowód: rzeczywisty serwer testowy z konfiguracją z `src/main.ts` zwrócił 400 dla poprawnego JSON-a. Izolowany test endpointu odpowiedzi wykazał, że treść trafia jako null. Nest wykrywa parser JSON dla zdjęć po nazwie middleware i dlatego nie instaluje swojego parsera globalnego.

Działania: wydzielono wspólną konfigurację parserów i jawnie dodano parser globalny po parserze zdjęć. Wdrożenie zmian zdjęć potwierdzono w historii GitHub Actions; poprawki nie wdrażano.

Kontrole: przed poprawką izolowany test HTTP potwierdził pustą treść, a test pełnej aplikacji zwracał HTTP 400. Po poprawce testy obejmują odpowiedź cloze, duży JSON zdjęcia, zwykły limit pozostałych endpointów oraz pełny zapis ćwiczenia i 46 testów powiązanych; wszystkie przeszły. Pełny zestaw: 214 testów zaliczonych.

Wynik: poprawka lokalna gotowa, niewdrożona. Po wdrożeniu można ponowić zachowaną odpowiedź.
