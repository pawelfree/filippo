# Przebudowa przepływu nauki

- Data: 2026-12-12
- Status: zakończono wdrożenie częściowej optymalizacji
- Cel: połączyć zapis i wybór kolejnego ćwiczenia, ograniczyć operacje transakcji i odczyty całej puli ćwiczeń.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [pomiary odczytu](2026-12-12-przyspieszenie-odczytu-nauki.md).
- Zmiany: odpowiedź może zwrócić następny przydział w tym samym żądaniu; identyfikator przydziału jest powiązany z identyfikatorem odpowiedzi, aby bezpiecznie ponawiać żądanie. Tryb powtórek nie rozpoczyna automatycznie nowego znaczenia bez potwierdzenia. Liczniki są odświeżane niezależnie od prezentacji kolejnego ćwiczenia.
- Zapis: połączono pierwsze odczyty transakcji, odczyty FSRS i kilka powiązanych zapisów SQL, zachowując transakcję, sprawdzenie migawki i ponawianie konfliktów.
- Odczyt: dodano wersjonowany wynik walidacji ćwiczenia i wyzwalacz unieważniający go po zmianie treści. Pierwszy odczyt waliduje historyczne rekordy; następne pobierają liczniki i identyfikatory bez przesyłania wszystkich treści.
- Pomiary testowe na izolowanym schemacie Neon: zapis i następny przydział 4,75 s, 26 operacji SQL; równoległy, nieblokujący odczyt liczników 0,82 s. Wcześniejsze trzy sekwencyjne etapy 12,72 s. Pomiary pojedyncze, w różnych warunkach sieciowych; 1 s nie osiągnięto.
- Kontrole: `npm test` 170/170; test serwera HTTP, ponowień, równoczesnych odpowiedzi, potwierdzenia przejścia do nowych słów, zmian ćwiczenia i FSRS przeszedł. Przed poprawką zapytania PostgreSQL oraz integracji modułów pełne testy ujawniły błędy; po poprawkach przeszły. Przed migracją nie było aktywnych zadań generowania.
- Wdrożenie: migrację `20261212000000_cloze_validation_cache` zastosowano do bazy Neon wskazanej w `.env`, a kontener lokalny przebudowano i uruchomiono. Region bazy to `us-east-2`. Pierwszy odczyt `/api/study/overview` po migracji zwrócił HTTP 200 po 2,53 s, kolejny po 0,98 s. Nie wdrażano Cloud Run.
- Wynik: trzy żądane zmiany działają lokalnie; pomiar poniżej 1 s dla całego przejścia nie został osiągnięty. Specyfikacja pozostaje aktywna ze względu na ten cel.
