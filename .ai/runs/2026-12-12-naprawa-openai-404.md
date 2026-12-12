# Naprawa OpenAI 404

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: przywrócić generowanie znaczeń i ćwiczeń po błędzie OpenAI HTTP 404.
- Diagnoza: działająca aplikacja otrzymała `model_not_found` i informację o wycofaniu `gpt-5`; minimalne rzeczywiste żądanie z tym modelem odtworzyło HTTP 404. Sam odczyt metadanych modelu daje 200 i nie dowodzi możliwości generowania.
- Dokumentacja OpenAI wskazuje `gpt-6.2-sol` jako następcę. Sprawdzany jest dostęp oraz zgodność z używanym formatem.
- Reprodukcja: minimalny POST `/v1/responses` z modelem z lokalnej konfiguracji dał HTTP 404 i `model_not_found`; ten sam test po zmianie modelu dał HTTP 200.
- Rozwiązanie: wspólny domyślny model `gpt-6.2-sol` dla obu generatorów, aktualizacja lokalnej konfiguracji, `.env.example` i README; szczegółowy komunikat dla `model_not_found`.
- Weryfikacja: dostęp do modelu, rzeczywiste żądanie z obowiązkowym wyszukiwaniem i Structured Outputs oraz pełne generowanie próbne znaczeń bez zapisu do bazy zakończyły się powodzeniem; próbny wynik zawierał 5 propozycji z ostrzeżeniami walidacji źródeł. Test regresyjny najpierw ujawnił oba wystąpienia starego modelu, a po poprawce przeszedł. Testy generatora i build poprawne.
- Lokalny kontener przebudowany, działający proces używa nowego modelu i endpoint aplikacji zwraca HTTP 200. Wersji chmurowej nie wdrażano ani nie zmieniano jej ustawień.
- Koszt: według dokumentacji OpenAI standardowa cena wejścia dla następcy to 2 USD za milion tokenów zamiast 1,25 USD dla `gpt-5`; cena wyjścia w obu przypadkach 10 USD za milion tokenów, dodatkowe koszty narzędzi mogą się różnić.
- Niezależnie w logach były błędy połączenia i limitu puli Neon; ich związku z 404 OpenAI nie stwierdzono.
- Wynik: zakończono lokalne wdrożenie.
