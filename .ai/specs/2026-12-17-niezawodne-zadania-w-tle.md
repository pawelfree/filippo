# Niezawodne zadania w tle

Status: active
Created: 2026-12-17

## TLDR

Generowanie znaczeń, przygotowanie ćwiczeń i rozpoznawanie zdjęć mają działać bez otwartej przeglądarki i bez stale uruchomionej instancji. Osobna usługa Cloud Run uruchamia workera z tego samego repozytorium i obrazu co aplikacja; Cloud Tasks dostarcza mu zlecenia, Cloud Scheduler uruchamia okresowe odzyskiwanie, a Neon przechowuje stan i wyniki. Nieudane przetworzenie zdjęcia jest sygnalizowane błędem, bez prośby o ponowne wgranie.

## Problem

Obecne workery znaczeń, ćwiczeń i zdjęć korzystają z zegarów `setInterval` w procesie aplikacji. Po skalowaniu usługi do zera zegary nie działają, a przy rozliczaniu za żądania CPU poza żądaniem może być ograniczone. Rekord w Neon nie uruchamia sam procesu. Obecny proces zdjęć rozpoczyna żądanie OpenAI przed zapisaniem identyfikatora odpowiedzi, więc między tymi operacjami istnieje luka, której nie da się odzyskać bez utrwalenia obrazu lub identyfikatora.

## Zamierzone zachowanie i zakres

- Po przyjęciu zlecenia jego wykonanie i odbiór wyników nie zależą od otwartej strony ani stale działającej instancji. Dotyczy zadań znaczeń, ćwiczeń na potrzeby nauki, automatycznego przygotowania ćwiczeń, zdjęć oraz automatycznej weryfikacji i naprawy ćwiczeń. Rozszerzenie o weryfikację wynika z późniejszego żądania ujednolicenia wszystkich procesów.
- Jeden kod i repozytorium; dwie usługi Cloud Run: publiczna aplikacja oraz prywatny worker, uruchamiane z tego samego obrazu różnymi poleceniami. Każda może skalować się do zera.
- Neon pozostaje źródłem prawdy o zadaniach i wynikach; Cloud Tasks dostarcza żądania, a Cloud Scheduler inicjuje okresowe odzyskiwanie oraz okresowe wyszukiwanie brakujących ćwiczeń.
- Użytkownik widzi aktualny stan, postęp i zrozumiały błąd w istniejących widokach. Przy nieudanym zdjęciu pokazujemy informację o błędzie przetwarzania, bez prośby o ponowne wgranie.
- Nie zapisujemy obrazów w bazie, kolejce, plikach kontenera, logach ani trwałym magazynie. Nie zmieniamy logiki FSRS, walidacji ćwiczeń ani zasad wyboru materiału.
- To niezawodność zadań, nie gwarancja dostępności usług zewnętrznych ani dokładnie jednokrotnego wykonania zewnętrznego wywołania.

## Architektura

```mermaid
flowchart LR
 U[Użytkownik] --> A[Aplikacja Cloud Run]
 A -->|zapis transakcyjny| DB[(Neon: zadanie i outbox)]
 A -->|publikacja po zapisie| Q[Cloud Tasks]
 Q -->|uwierzytelniony POST| W[Worker Cloud Run]
 W --> DB
 W --> O[OpenAI]
 S[Cloud Scheduler] -->|uwierzytelniony POST| W
 W -->|publikacja lub ponowienie| Q
```

Aplikacja zapisuje zadanie i wpis outbox w jednej transakcji, po czym podejmuje próbę publikacji. Niepowodzenie publikacji nie cofa przyjętego zadania. Worker odbiera krótki identyfikator zadania i etap; pobiera dane z bazy i odpowiada dopiero po trwałym zapisaniu wyniku etapu lub następnego kroku w outbox. Worker odzyskiwania, wywoływany przez Scheduler cztery razy dziennie, publikuje oczekujące wpisy, znajduje zadania bez dalszej pracy, odzyskuje wygasłe dzierżawy i uruchamia cykl brakujących ćwiczeń zgodnie z obecnym progiem. Automatyczne wyszukiwanie brakujących ćwiczeń uruchamia się wraz z Scheduler cztery razy dziennie; zachować wyłącznik `FILIPPO_DISABLE_BACKGROUND_GENERATION`.

Nie zakładać, że pojedyncza próba publikacji czy start kolejki są atomowe z transakcją PostgreSQL. Publikacja outbox może się powtórzyć; warunkowe przejęcie etapu i zapis pod tokenem dzierżawy zapewniają idempotencję. Nazwa zadania Cloud Tasks jest deterministyczna dla identyfikatora wpisu outbox; `ALREADY_EXISTS` oznacza, że utworzenie tej samej wysyłki zostało już przyjęte, lecz nie dowodzi wykonania pracy. Odzyskiwanie po utracie zadania tworzy nową generację wysyłki z nowym identyfikatorem i sprawdza aktualny stan w bazie. Nie opierać poprawności na ograniczonym czasie deduplikacji Cloud Tasks.

## Model danych

Zachować istniejące rekordy domenowe zadań i ich identyfikatory: `LexicalSenseGenerationJob`, zadania generowania ćwiczeń, `BackgroundExerciseBatch` i `PhotoRecognitionJob`. Wprowadzić trwały `TaskOutbox` z identyfikatorem, rodzajem zadania, identyfikatorem rekordu domenowego, etapem, generacją wysyłki, czasem planowanego wykonania, statusem publikacji, liczbą prób, ostatnim bezpiecznym kodem błędu i znacznikami czasu. Unikalność logicznego kroku/generacji i indeksy wyszukiwania oczekujących wpisów są egzekwowane w bazie. Polimorficzne odwołanie typu i ID nie jest kluczem obcym; usunięcie rekordu domenowego unieważnia wysyłkę bez odtworzenia zadania.

Każdy typ zadania musi trwale posiadać stan etapu, numer próby, `nextAttemptAt`, token i termin dzierżawy oraz zapisany identyfikator odpowiedzi OpenAI, jeżeli jego etap może być wznawiany; istniejące pola wykorzystywać ponownie. Zapis wyniku, postępu i następnego kroku jest transakcyjny. Stan wewnętrzny może rozróżniać `queued`, `running`, `waiting`, `ready`, `partial`, `failed`, `cancelled`; istniejące publiczne stany i odpowiedzi API zachować lub jawnie zmapować. Automatyczna weryfikacja ma osobny rekord `VerificationJob` ze stanem, dzierżawą i błędem; jednocześnie może istnieć tylko jedno aktywne zadanie. Żadne dane obrazu, klucze ani pełne odpowiedzi zewnętrznych błędów nie trafiają do outbox ani logów.

```mermaid
flowchart LR
 classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
 classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af
 entity_1["TaskOutbox: typ, rekord, etap, generacja"]:::newEntity
 entity_2["LexicalSenseGenerationJob"]:::existingEntity
 entity_3["Zadanie ćwiczeń / BackgroundExerciseBatch"]:::existingEntity
 entity_4["PhotoRecognitionJob"]:::existingEntity
 entity_5["VerificationJob"]:::newEntity
 entity_1 -->|logiczne odwołanie, wiele do jednego| entity_2
 entity_1 -->|logiczne odwołanie, wiele do jednego| entity_3
 entity_1 -->|logiczne odwołanie, wiele do jednego| entity_4
 entity_1 -->|logiczne odwołanie, wiele do jednego| entity_5
```

## Kontrakt wykonania

- `POST /internal/tasks/execute`: uwierzytelniony przez IAM/OIDC Cloud Tasks; wersjonowana treść `{ "outboxId": "…" }`, bez danych użytkownika. Worker sprawdza wpis i stan domenowy w Neon, atomowo przejmuje należny etap tokenem dzierżawy i wykonuje jedną ograniczoną czasowo jednostkę pracy.
- `POST /internal/tasks/reconcile`: uwierzytelniony przez IAM/OIDC Cloud Scheduler; wywołuje ograniczoną porcję odzyskiwania i okresowy skan. Dalsza praca jest planowana trwale, nie kontynuowana po zakończeniu odpowiedzi HTTP.
- Dla już wykonanego, anulowanego, nieistniejącego lub nieaktualnego etapu zwrócić `2xx` bez skutków. Jeśli inna próba ma ważną dzierżawę, nie wykonywać pracy; odzyskiwanie po wygaśnięciu musi zapewniać postęp nawet po zwróceniu `2xx`.
- `2xx` dopiero po zatwierdzeniu trwałego stanu; dla błędu przejściowego, którego nie udało się trwale zaplanować, zwrócić kod ponawiany przez Cloud Tasks. Trwałe błędy są zapisywane i potwierdzane `2xx`. Nie używać samych nagłówków Cloud Tasks jako uwierzytelnienia.
- Jawnie ustawić limity kolejki, równoległość i timeout krótszy niż termin Cloud Tasks oraz timeout Cloud Run; domyślnie jeden równoczesny etap na zadanie i ograniczona równoległość globalna. Limit HTTP Cloud Tasks to maksymalnie 30 minut; podzielić pracę na krótsze etapy. [Dokumentacja](https://docs.cloud.google.com/tasks/docs/quotas).
- Po utracie odpowiedzi HTTP wznowiona próba ponownie odczytuje bazę, nie zakłada, że wcześniejsze wykonanie się nie udało. Nie wykonywać pracy po zakończeniu odpowiedzi.

## OpenAI, ponawianie i zdjęcia

- Dla istniejącego zadania utrwalać identyfikator odpowiedzi OpenAI przed odpytywaniem. Jeśli odpowiedź oczekuje, zapisać `waiting` oraz kolejne sprawdzenie; nie utrzymywać żądania aktywnego przez cały czas generowania. Harmonogram z rosnącym odstępem i limitem wieku/prób ma zapobiegać częstemu odpytywaniu i nieskończonym ponowieniom; na początek 15 s, 30 s, 60 s, potem co najwyżej co 2 minuty, do skonfigurowanego limitu 30 minut. Limit i faktyczne okno dostępności odpowiedzi zweryfikować z używanym API przed wdrożeniem; brak dostępnego wyniku oznacza trwały błąd, nie pusty sukces.
- Błędy sieci, 429 i 5xx traktować jako przejściowe z ograniczonym backoff i uwzględnieniem `Retry-After`; błędy konfiguracji, odmowy, niedostępnego wyniku i walidacji klasyfikować jawnie jako trwałe lub częściowe zgodnie z istniejącymi kontraktami. Po wyczerpaniu limitu zapisać powód i stan błędu. Nie uruchamiać nowego płatnego generowania jedynie z powodu utraty odpowiedzi na odczyt.
- Żądanie rozpoczęcia generowania i zapis zewnętrznego ID nie są atomowe. Jeśli nie wiadomo, czy OpenAI przyjęło żądanie, nie twierdzić, że dokładnie jedno wywołanie jest gwarantowane. Nie wysyłać automatycznie nowego żądania w niejednoznacznym stanie bez potwierdzonego mechanizmu idempotencji dostawcy; oznaczyć błąd o nieznanym wyniku i zapewnić widoczność kosztowego ryzyka.
- Dla zdjęcia utworzyć trwały rekord `starting` przed przekazaniem obrazu bezpośrednio do OpenAI w ramach żądania użytkownika. Zapis ID i pierwszego kroku outbox wykonać atomowo po otrzymaniu ID. Jeśli etap startu się nie powiedzie, upłynie termin, zapis ID się nie powiedzie lub wynik OpenAI wygaśnie, rekord przechodzi w `failed` z informacją „Nie udało się przetworzyć zdjęcia”. Nie prosić o ponowne wgranie i nie deklarować możliwości automatycznego odzyskania obrazu. Jeżeli baza jest niedostępna przed utworzeniem rekordu, zwrócić błąd w odpowiedzi HTTP; nie potwierdzać przyjęcia zadania. Odzyskiwanie oznacza przeterminowane `starting` jako błąd, nie ponawia wysłania obrazu.
- OpenAI dokumentuje, że background mode tymczasowo przechowuje treść żądania i odpowiedź również przy `store: false`; oznacza to czasowe przechowywanie zdjęcia po stronie OpenAI, mimo zakazu jego utrwalania przez aplikację. Zweryfikować konfigurację, retencję i możliwość odczytu przed wdrożeniem; nie traktować ich jako bezterminowej gwarancji. [Dokumentacja OpenAI](https://developers.openai.com/api/docs/guides/background). Po przejęciu i zatwierdzeniu wyniku zdjęcia przekazanie brakujących znaczeń do kolejki oraz zapis stanu muszą być atomowe, bez duplikatów po ponowieniu.

Przy automatycznej weryfikacji użytkownik może zamknąć stronę albo polecić zatrzymanie po bieżącym kroku; po powrocie widzi stan i dotychczasowe wyniki. Pojedyncza weryfikacja i poprawa korzystają z obecnych synchronicznych wywołań OpenAI, więc w razie utraty procesu podczas kroku jego wynik jest niepewny: po wygaśnięciu dzierżawy zadanie otrzymuje jawny błąd, nie jest automatycznie powtarzane. Taka granica nie zapewnia wznowienia pojedynczego wywołania, lecz zapobiega niejawnej ponownej płatnej próbie.

## Widok i obserwowalność

Zachować listy i szczegóły w administracji oraz dotychczasowy postęp nauki. Pokazać etykiety oczekiwania, wykonywania, oczekiwania na wynik, ponawiania, ukończenia, częściowego wyniku i błędu tam, gdzie odpowiadają rzeczywistemu stanowi. Trwały błąd ma krótki bezpieczny opis; zadania znaczeń i ćwiczeń mogą zachować istniejące ręczne ponowienie. Błąd zdjęcia nie zawiera prośby o przesłanie go ponownie. Czas ostatniej aktualizacji i próby oraz identyfikator zadania pomagają diagnozować problem.

Logi strukturalne zawierają typ, ID zadania, etap, numer próby, czas i bezpieczną kategorię błędu; bez obrazów, pełnych danych słownikowych i sekretów. Skonfigurować alert na długo zalegające zadania, wyczerpane próby i powtarzające się błędy odzyskiwania; odróżniać brak nowych zadań od awarii harmonogramu.

## Bezpieczeństwo i konfiguracja

Worker nie jest publicznie dostępny: osobne konta usługowe Cloud Tasks i Scheduler mają tylko `run.invoker` dla workera, aplikacja/worker mają minimalne uprawnienia do dodawania zadań, a tożsamość usługi i audiencja OIDC są jawne. Sekrety i dostęp do Neon/OpenAI są przekazywane istniejącym bezpiecznym mechanizmem, bez utrwalania w repozytorium. Użyć odpowiedniej lokalizacji kolejki i usług; limity, retry, timeouty, harmonogram oraz adres workera są konfigurowalne, a wymagane ustawienia Cloud Tasks są sprawdzane przy starcie.

Aplikacja i worker używają wyłącznie Cloud Tasks. Testy izolują zależności zewnętrzne atrapami; lokalny proces wykonawczy nie jest uruchamiany. Brak konfiguracji Cloud Tasks powoduje błąd startu.

## Migracja, wdrożenie i wycofanie

Decyzja użytkownika z 2026-12-17: konfiguracja kolejki, modeli, kont, sekretów, uprawnień i usług pozostaje w GCP. GitHub Actions nie przechowuje nowych zmiennych tych ustawień i aktualizuje tylko obrazy dwóch wcześniej skonfigurowanych usług; gdy worker nie istnieje, etap wdrożenia kończy się przed aktualizacją aplikacji. Pierwsze utworzenie workera wymaga obrazu z budowy GitHub i konfiguracji w GCP; migracja może być już wykonana przed nieudanym etapem deploy.

Migracja schematu jest addytywna i poprzedza wdrożenie kompatybilnego kodu. Wdrożyć prywatnego workera i zasoby IAM/kolejki/harmonogramu, zweryfikować gotowość, a dopiero potem włączyć publikację; podczas przełączenia uruchomiony może być tylko jeden mechanizm przejmowania danego typu pracy. Wygasłe zadania `running`, oczekujące i zadania z ID OpenAI po wdrożeniu są zinwentaryzowane i bezpiecznie wznawiane; terminalne pozostają terminalne. Przypadki bez ID i z niepewnym uruchomieniem kończą się jawnym błędem. Wcześniejsze rekordy zdjęć zachowują historię.

Rollback: zatrzymać nowe publikacje i Scheduler, pozwolić aktywnym dzierżawom wygasnąć, zatrzymać odbiór kolejki, uzgodnić outbox z rekordami domenowymi i dopiero wtedy uruchomić poprzedni tryb, jeśli środowisko zapewnia jego wykonanie. Nie usuwać ani nie cofać addytywnych danych do czasu rozliczenia zadań. Stary worker z zegarem nie zapewnia działania przy zerowych instancjach, więc rollback przywraca również to ograniczenie. Konfigurację i kroki infrastruktury utrzymywać w wersjonowanym procesie wdrożenia bez automatycznego wykonywania migracji przez start każdej instancji.

## Scenariusze awarii i ograniczenia

- Awaria po commicie bazy, przed Cloud Tasks: wpis outbox zostaje opublikowany przez odzyskiwanie.
- Cloud Tasks przyjęło zadanie, ale odpowiedź publikacji zginęła: powtórna publikacja lub nowe dostarczenie nie zapisuje wyniku dwukrotnie.
- Proces pada w trakcie etapu lub odpowiedź przekracza timeout: po wygaśnięciu dzierżawy etap jest odzyskiwany; spóźniona próba nie może zapisać wyniku.
- Utrata lub wyczerpanie zadania w kolejce: okresowy skan wykrywa rekord bez skutecznego dalszego kroku i planuje następną generację wysyłki, z globalnym limitem prób.
- Równoczesne usunięcie/reset powiązanych danych: zapis wyniku w transakcji weryfikuje aktywny rekord i token; nie odtwarza usuniętych danych ani nie tworzy osieroconych ćwiczeń.
- Błąd IAM lub konfiguracji: kontrola wdrożenia i alert ujawniają problem; zadania nie są oznaczane jako ukończone.
- Niedostępność Neon, OpenAI, Tasks lub Scheduler może opóźniać wykonanie; czas odzyskania nie jest gwarantowany podczas awarii dostawcy. Monitorowanie powinno wykrywać również niedziałający harmonogram.

## Koszty

Dwie usługi Cloud Run, obie z minimalną liczbą instancji zero; Cloud Tasks i jeden cykliczny Cloud Scheduler są rozliczane według ich cenników, z pulami bezpłatnymi współdzielonymi na koncie. Cykliczne kontrole i polling zużywają zasoby Cloud Run oraz odczyty Neon. Ustalić budżet i alerty dla GCP oraz OpenAI; nie podawać gwarancji zerowego rachunku. [Cloud Tasks](https://cloud.google.com/tasks/pricing), [Cloud Scheduler](https://cloud.google.com/scheduler/pricing), [Cloud Run](https://cloud.google.com/run/pricing).

## Kryteria akceptacji

- [ ] Wszystkie przepływy: znaczenia, ćwiczenia na żądanie, ćwiczenia w tle, zdjęcia oraz automatyczna weryfikacja i poprawa ćwiczeń kończą się lub pokazują błąd bez otwartej przeglądarki i przy skalowaniu obu usług do zera.
- [ ] Wpis zadania oraz outbox są zapisywane atomowo; utracona publikacja i utracone zadanie Cloud Tasks są odzyskiwane.
- [ ] Wznowienie, równoczesne i powtórne dostarczenie oraz wygasła dzierżawa nie powodują podwójnego zapisu ani zapisu przez nieaktualnego workera.
- [ ] Zadania ze znanym ID OpenAI wznawiają odbiór bez nowego generowania; niejednoznaczne rozpoczęcie i utrata wyniku są jawnie sygnalizowane.
- [ ] Nieudane zdjęcie pokazuje błąd bez prośby o ponowne wgranie; żaden obraz nie jest przechowywany w bazie, kolejce ani logach.
- [ ] Administracja pokazuje aktualny status, wynik częściowy/błąd i istniejące funkcje; reset i usunięcie nie wskrzeszają danych.
- [ ] Uprawnienia i endpointy workera blokują nieautoryzowany dostęp; działanie lokalne i testowe nie wymaga GCP.
- [ ] Wdrożenie, migracja, odzyskanie starych prac, rollback, alerty oraz limity kosztów są udokumentowane i sprawdzone.
- [ ] Testy integracyjne obejmują awarie opisane powyżej, a kontrola na odizolowanym środowisku GCP potwierdza skalowanie do zera i wznowienie prawdziwego zadania; zdjęcia testować bez utrwalania obrazu.

## Pytania otwarte

Brak blokujących decyzji produktowych. Limity retry, opóźnienia i retencję odpowiedzi OpenAI należy potwierdzić podczas implementacji; podane wartości są początkowymi ustawieniami technicznymi, nie gwarancją dostawcy.

## Phasing i Implementation Plan

### Faza 1 — trwałe dostarczenie i worker

1. Dodać addytywny model outbox, migrację i port dostarczania; transakcyjnie zapisywać zadania i wysyłki. Sprawdzić utratę publikacji, równoczesne wysyłki i powtórne dostarczenie.
2. Uruchomić oddzielny prywatny proces HTTP workera z tego samego obrazu; dodać przejęcie, dzierżawy, endpointy oraz lokalny adapter. Sprawdzić brak dostępu anonimowego i zachowanie po restarcie.
3. Skonfigurować Cloud Tasks, Scheduler, uprawnienia, recovery i alerty; przetestować scenariusze awarii oraz wdrożenie i rollback na izolowanym środowisku. Przełączanie typów prac pozostaje wyłączone do ich migracji.

### Faza 2 — generowanie znaczeń i ćwiczeń

4. Przenieść znaczenia na jednostki pracy z zapisanym ID OpenAI i opóźnionym odczytem; zachować API, propozycje, ponawianie i historię. Sprawdzić niejednoznaczny start, awarię odczytu oraz wznowienie.
5. Przenieść generowanie ćwiczeń na żądanie i w tle; zachować walidację, limity, wybór znaczeń, zachowanie częściowych wyników oraz okresowy skan. Sprawdzić równoległy przydział, reset i atomowy zapis.

### Faza 3 — zdjęcia i kontrola końcowa

6. Utworzyć rekord przed wysłaniem zdjęcia, zakończyć integrację etapów OpenAI i komunikatów błędów bez prośby o ponowne wgranie. Sprawdzić awarię przed i po zapisie ID, wygaśnięcie wyniku, brak obrazów w trwałych danych oraz atomowe przekazanie znaczeń.
7. Przenieść automatyczną weryfikację i naprawę ćwiczeń z pętli przeglądarki do trwałych zadań, zachować zatrzymywanie po kroku i blokować zapisy przez przeterminowaną dzierżawę.
8. Sprawdzić pełną ścieżkę na odizolowanym Cloud Run, w tym zejście do zera, duplikaty, awarie, limity, alerty, stany administracji i rollback. Uruchomić wymagane testy projektu i build; odnotować wyniki oraz realne ograniczenia.

## Powiązane dokumenty

- [Rozpoznawanie zdjęć w tle](2026-12-17-rozpoznawanie-zdjec-w-tle.md) — opisuje zachowanie i kryteria specyficzne dla zdjęć; niniejsza specyfikacja określa wspólny mechanizm wykonania i odzyskiwania.
- [Dziennik specyfikacji](../runs/2026-12-17-specyfikacja-zadan-w-tle.md)
- [Uwierzytelnione zadania Cloud Run](https://docs.cloud.google.com/run/docs/triggering/using-tasks)
- [Semantyka idempotencji Cloud Tasks](https://docs.cloud.google.com/workflows/docs/understand-idempotency)

## Postęp implementacji — 2026-12-17

Zaimplementowano outbox, workera, integrację Cloud Tasks, harmonogram odzyskiwania, zadania generowania, zdjęcia i automatyczną weryfikację oraz przygotowano workflow aktualizujący obrazy i instrukcję konfiguracji usług w GCP. Build i 237 testów aplikacji oraz dodatkowe testy integracyjne na odizolowanej bazie Neon przeszły. Testy używają atrap OpenAI i Cloud Tasks. Weryfikacja na odizolowanym GCP, rzeczywiste IAM, skalowanie do zera, wygląd w przeglądarce i działanie rzeczywistego OpenAI pozostają do sprawdzenia; kryteria wymagające tych kontroli pozostają otwarte. Migracje należy uruchomić przed użyciem nowego kodu.


## Zmiana decyzji — 2026-12-17

Na żądanie użytkownika Cloud Tasks jest jedynym trybem wykonania; aplikacja i worker nie mają przełącznika `FILIPPO_TASK_MODE`. Cztery uruchomienia Scheduler dziennie służą odzyskiwaniu oraz uruchamiają skan ćwiczeń; przygotowanie brakujących ćwiczeń może więc rozpocząć się do sześciu godzin później. Lokalny adapter nie jest obecnie zaimplementowany.

Usunięto dawny cykl lokalnego skanowania ćwiczeń, powiązane martwe metody oraz pętlę odpytywania generatora. Zapis wyników i metody etapów pozostają współdzielone z workerem Cloud Tasks.
