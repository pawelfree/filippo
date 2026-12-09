# Diagnoza błędu klucza OpenAI

Data: 2026-12-09
Status: zakończono — przyczyna ustalona; potrzebne uruchomienie serwera przez użytkownika.

Cel: ustalić przyczynę błędu autoryzacji przy generowaniu ćwiczeń.
Powiązana specyfikacja: [przydział ćwiczenia](../specs/implemented/2026-12-09-przydzial-cwiczenia.md).

Działania: porównano obecność i zgodność kluczy bez ujawniania ich wartości; odczytano wyłącznie wyniki porównania środowiska serwera. Sprawdzono oba klucze odczytem listy modeli OpenAI.

Kontrole: klucz odziedziczony przez serwer odpowiada zmiennej środowiskowej i daje HTTP 401 invalid_api_key; inny klucz z .env daje HTTP 200. Serwer nie był zatrzymywany ani restartowany.

Wynik: środowisko procesu ma pierwszeństwo przed .env. Uruchomienie lokalnego serwera z usuniętą zmienną OPENAI_API_KEY pozwoli dotenv wczytać klucz z .env. Po restarcie użytkownik musi ponowić generowanie; faktyczne generowanie nie zostało powtórzone.
