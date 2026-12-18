# Automatyczna weryfikacja po generowaniu

Data: 2026-12-18
Status: implementacja zakończona; kontrola wizualna i chmurowa otwarta

Cel i kryteria: [specyfikacja](../specs/2026-12-18-automatyczna-weryfikacja-po-generowaniu.md).

Działania: analiza weryfikacji, outbox, dzierżaw, wznowienia OpenAI i obu kolejek generowania. Ocena, poprawa oraz kontrola poprawki są odrębnymi wywołaniami; poprawa zwiększa licznik prób przed wywołaniem.

Następny krok: zaprojektować trwałe etapy, atomowe liczenie prób i uruchamianie po opróżnieniu kolejki.

Ustalenia: VerificationJob nie przechowuje etapu ani identyfikatora odpowiedzi, a poprawa zapisuje próbę przed wysłaniem i następnie wykonuje drugie niezależne żądanie oceny. Generowanie na żądanie i w tle korzysta z osobnych tabel oraz outbox. Istniejący indeks uniemożliwia więcej niż jedno aktywne zadanie weryfikacji, ale nie rozstrzyga wyścigu z powstającymi zadaniami generowania.

Wynik: przygotowano wymagania i zidentyfikowano potrzebę migracji oraz przebudowy etapów; kod aplikacji nie został zmieniony, testów implementacji nie wykonano. Następny krok: zaprojektować transakcyjne utrwalanie etapów i wyniku poprawy, wznowienie po ID oraz atomowe wykrywanie opróżnienia obu kolejek, po czym dodać testy awarii i wyścigów.

2026-12-18: użytkownik doprecyzował: nie pokazywać akceptacji AI, a ćwiczenia niepoprawione po próbach wyświetlać w osobnej sekcji administracji.

Zaimplementowano osobną sekcję ćwiczeń po wyczerpanych próbach poprawy i usunięto listę oraz licznik zaakceptowanych ćwiczeń. Sprawdzenia: build przeglądarki, 4 testy administracji i 2 testy design systemu przeszły. Kontrola wizualna w przeglądarce nie została wykonana.

Stan po pierwszym etapie: pozostały trwałe etapy OpenAI, odzyskiwanie i atomowy start po opróżnieniu kolejek. Zrealizowano je w kontynuacji poniżej.

Kontynuacja: dodano migrację i trwały stan trzech etapów OpenAI, ponawianie odczytów, blokadę niejednoznacznego rozpoczęcia oraz transakcyjne utrwalanie liczby prób i wyniku. Zadania uruchamiają się po opróżnieniu kolejek; równoległe zakończenie i powtórne dostarczenie obsługują ograniczenie jednej weryfikacji i ponowienia transakcji. Ręczne endpointy oceny i poprawy również zlecają pracę w tle. Aktywne przydziały nauki odraczają poprawę.

Kontrole: build przeszedł; pełny zestaw 242 testów oraz późniejsze testy integracyjne kolejki i weryfikacji przeszły, w tym trzy etapy, odzyskiwanie identyfikatora, utratę identyfikatora, dwie kolejki i równoczesne ukończenie. Migracje zastosowano tylko na izolowanych schematach testowych. Host przeglądarki niedostępny; rzeczywistego OpenAI i Cloud Run nie sprawdzono. Przed wdrożeniem wymagane zastosowanie migracji.
