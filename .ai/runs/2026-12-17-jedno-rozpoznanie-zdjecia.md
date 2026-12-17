# Jedno rozpoznanie zdjęcia

Data: 2026-12-17
Status: zakończony

Cel: w tym samym wywołaniu rozpoznać zdjęcie i zwrócić włoskie odpowiedniki samodzielnych polskich pozycji, bez osobnego wywołania tłumaczenia. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).

Działania: skill zwraca włoskie odpowiedniki samodzielnych polskich pozycji w odpowiedzi z analizy obrazu. Usunięto osobny endpoint i wywołanie tłumaczenia; worker sprawdza otrzymane włoskie hasła.

Kontrole: build, siedem testów obejmujących odpowiedź modelu, frontend, administrację, testową bazę, duplikaty oraz design system. OpenAI było atrapą; prawdziwego zdjęcia nie sprawdzano.

Wynik: jedno wywołanie AI na zdjęcie; odczyt statusu zadania jest osobnym zapytaniem do OpenAI bez ponownego generowania. Funkcja w tle pozostaje ograniczona przez możliwość zatrzymania instancji, zgodnie ze specyfikacją. Zmian nie wdrożono.
