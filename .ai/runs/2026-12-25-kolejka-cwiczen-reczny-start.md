# Kolejka ćwiczeń i ręczny start

Data: 2026-12-25
Status: zakończony — kontrola na wdrożeniu otwarta

Cel: ograniczyć generowanie do dwóch paczek, odraczać limity i dodać ręczny start skanowania. [Specyfikacja](../specs/2026-12-25-kolejka-cwiczen-i-reczny-start.md).

Działania: sprawdzono istniejące zadania Cloud Tasks, obsługę 429 i skanowanie; obecne skanowanie tworzy wiele paczek naraz.

Działania: dodano globalny limit dwóch aktywnych paczek w bazie, wraz z oczekiwaniem na wynik; nieprzyjęte paczki czekają bez wygaśnięcia. Potwierdzony limit OpenAI jest ponawiany do ośmiu razy z rosnącym opóźnieniem; nieznany wynik pozostaje błędem. Bezpieczne komunikaty trafiają do raportu. Przycisk w raporcie planuje skan brakujących ćwiczeń poprzez outbox; ręczny skan uwzględnia wcześniejsze błędy.

Kontrole: build, kontrola design systemu i testy interfejsu przeszły. Na oddzielnej testowej bazie Neon przeszły testy pięciu równoległych workerów, dwóch równoczesnych ręcznych skanów, długiego oczekiwania i istniejące testy outbox. Testy jednostkowe objęły limity, wyczerpanie prób i niejednoznaczny wynik. Host przeglądarki jest niedostępny; wizualna kontrola i sprawdzenie na GCP pozostają otwarte. Nie uruchamiano produkcyjnych generowań.

Wynik: zmiana przygotowana w repozytorium; wdrożenie jest potrzebne, aby przycisk i limit działały w aplikacji.
