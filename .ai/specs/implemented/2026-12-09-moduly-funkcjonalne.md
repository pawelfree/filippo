# Wydzielenie modułów funkcjonalnych

Status: implemented
Created: 2026-12-09
Implemented: 2026-12-09 — kryteria spełnione; specyfikację przeniesiono do implemented po lokalnej weryfikacji.

## TLDR i problem

Przed zmianą moduły Nest były w `src/features.module.ts`, ale `ClozeService` łączy sesję, ocenę, wybór i zapis ćwiczeń oraz worker generowania, a `LexicalSensesService` łączył katalog, propozycje, zlecenia i wywołanie AI. FSRS i obserwacja gramatyczna były wywoływane w transakcji sesji; generator ćwiczeń był konstruowany w serwisie. Same nazwy modułów nie pozwalają wymienić tych funkcji. Refaktoryzacja ma ustanowić realne, sprawdzalne granice funkcjonalne, zachowując istniejące zachowanie.

Specyfikacja rozwija granice opisane w [specyfikacji kierunkowej](../2026-12-09-aplikacja-nauki-architektura.md) i [wznowieniu sesji](../2026-12-09-wznowienie-i-moduly.md); zachowuje ich wymagania i nie zmienia statusu niezweryfikowanych kryteriów.

## Resolved assumptions (autonomous defaults)

- Jedna specyfikacja dla wspólnego celu wydzielenia modułów; fazy mogą być wdrażane i weryfikowane osobno. Samodzielne zmiany funkcji nie są jej przedmiotem.
- Jeden proces Nest i istniejąca baza SQLite; brak migracji, nowych zewnętrznych usług, funkcji i zmian API.
- Wymienność oznacza zastąpienie implementacji kontraktu w kompozycji bez edycji konsumenta; zgodność danych i transakcji jest obowiązkiem nowej implementacji. Nie obiecujemy niezależnego wdrażania czy wymiany schematu bez migracji.
- Aktualny interfejs użytkownika, polskie komunikaty, formalne oceny, ponowienia i historia pozostają bez zmian, w tym dla starszych danych. Wątpliwości rozstrzyga istniejący kod i testy.

## Docelowe granice i kontrakty

Każdy moduł ma publiczny kontrakt typów, operacji i tokenów oraz implementację za nim. Konsumenci nie importują prywatnych implementacji innych modułów ani ich tabel; składanie implementacji wykonuje Nest. Kontrakty opisują wartości wejściowe, wynik, błędy oraz własność transakcji. Nie eksportować typów kart `ts-fsrs`, obiektów ORM ani implementacji OpenAI jako kontraktów domenowych. Każdy port serwerowy musi mieć test podmiany implementacji w kontenerze oraz test zachowania; czyste reguły przeglądarki weryfikuje się przez test kontraktu funkcji i integrację z ekranem.

| Moduł | Obowiązek i publiczne operacje | Stan/implementacja |
|---|---|---|
| Katalog znaczeń | lista/szczegóły, edycja, usunięcie, projekcja dla generatora, kontrola powtórzeń i transakcyjne zatwierdzenie | tylko on zarządza znaczeniami; weryfikacja tożsamości bez zmiany obecnych zasad |
| Generowanie znaczeń | utworzenie paczki, generowanie propozycji, odczyt, zatwierdzenie/odrzucenie | generator to osobny port; katalog zatwierdza w tej samej transakcji co decyzja |
| Katalog ćwiczeń | wybór i zapis ćwiczeń, użycie, przydział i walidacja istniejących danych | zachowuje rotację, jedną odpowiedź i zgodność starych zapisów |
| Generowanie ćwiczeń | `generate(ids)` zwraca cztery sloty i błędy; wykorzystuje projekcje znaczeń, profil i taksonomię | implementacja OpenAI wymieniana tokenem, limity i błędy bez zmian |
| Ocena odpowiedzi | ocena poprawności i rozwiązanie dla ćwiczenia i tekstu | czysta funkcja/kontrakt; edycja liter i domyślna ocena przeglądarki pozostają zgodne z obecnym zachowaniem |
| Planowanie powtórek | wybór należnych, zapis formalnej oceny, odczyt stanu i konfiguracji | FSRS za portem; jedna transakcja z próbą i profilem; utrwalenie nie zapisuje kolejnej oceny |
| Profil gramatyczny | odczyt profilu i zapis obserwacji formalnej odpowiedzi | ten sam dziennik i odtwarzanie; zapis w transakcji odpowiedzi |
| Taksonomia | odczyt węzłów i danych dla generatora | obecne pliki, walidacja i identyfikatory |
| Sesja nauki | tworzenie, wznawianie, aktualna pozycja, odpowiedź, kolejka utrwaleń | koordynuje kontrakty, zachowuje kolejność i idempotencję |
| Przetwarzanie zadań | uruchomienie, pobranie stanu, ponowienie, wznowienie po awarii | istniejące dwa typy zleceń i ich odmienne zasady; nie wymuszać jednej fałszywej abstrakcji |

Statystyki i symulacja są konsumentami planowania; administracja i ekrany są adapterami istniejących funkcji, nie osobnymi właścicielami logiki. Definicje dat i tożsamości są współdzielonymi pojęciami domeny, a nie importem prywatnego serwisu sesji.

## Własność danych i istniejące przepływy

Katalog znaczeń posiada `LexicalSense`; generowanie znaczeń posiada `LexicalSenseGenerationJob`, `LexicalSenseGenerationProposal`, `RejectedLexicalSenseProposal` oraz historię wyników generowania. Katalog ćwiczeń posiada `ClozeExercise` i `ClozeExerciseUsage`; sesja posiada `ClozeSession`, `ClozeAttempt`, `StudyAttempt`; planowanie posiada `FsrsState`, `FsrsReview`, `FsrsConfigRevision`; profil posiada `GrammarObservation`. Pozostałe historyczne tabele należy zachować i skatalogować przed zmianą ich użycia. Zależności między rekordami w jednej bazie nie upoważniają konsumenta do odczytu cudzej tabeli.

Istniejące API `study` nadal obsługuje `overview`, `next`, formalną ocenę i reset. Token prezentacji, kolejność i idempotencja są własnością sesji/wyboru nauki, planowanie udostępnia dane i transakcyjne zapisanie oceny. Reset jest jedną jednostką pracy koordynującą usunięcie prób cloze, sesji, użycia, prób study, ocen i kart oraz zwiększenie rewizji konfiguracji, w kolejności zgodnej z zależnościami; stare tokeny po nim nie działają, a dziennik profilu gramatycznego pozostaje zachowany. Zachować odrębne reguły utrwalenia obu ścieżek. Testy obejmują obie ścieżki formalne i reset.

Stan generowania ćwiczeń jest fizycznie w `ClozeSession`: sesja posiada rekord i udostępnia transakcyjne przejęcie zadania, sprawdzenie aktywności, zapis postępu i ukończenie. Worker nie modyfikuje tabeli sesji bez tego portu. Wspólny zapis ćwiczeń i postępu jest atomowy; po usunięciu sesji worker nie zapisuje wyników. Po restarcie zadania cloze `running` stają się `failed`, `queued` pozostają do wykonania; zadania znaczeń `queued` i `running` stają się `failed` z `server_restarted`. Obie polityki mają osobne testy.

Porty do podmiany obejmują co najmniej generator znaczeń, generator ćwiczeń, katalog znaczeń, katalog ćwiczeń, harmonogram, profil, taksonomię, ocenę i wykonawcę zadań. Testy podmiany dostawców AI wykonują się bez sieci. Reguły typowania w przeglądarce są czyste i testowane przez publiczne zachowanie, nie przez kontener Nest.

## Kontrakty robocze i kolejność rozdzielania

Kontrakty mają wyrażać potrzeby konsumenta; przedstawione nazwy operacji są minimalnym zakresem, a szczegółowe typy powstają przed ich wdrożeniem na podstawie aktualnych wartości API i testów:

- `MeaningCatalog`: wyszukanie istniejących dla listy wejściowej, stronicowanie i edycja, usunięcie, projekcje po ID oraz zapis zatwierdzonej propozycji w jednostce pracy. `MeaningGeneration`: przyjmowanie paczki, lista i ponawianie zleceń, lista i decyzja o propozycjach. `MeaningGenerator`: lista wejść i już istniejące znaczenia → wynik, ostrzeżenia lub błąd; adapter OpenAI nie decyduje o zatwierdzeniu.
- `ExerciseCatalog`: pobranie dostępnych/przydzielonych ćwiczeń, zapis wygenerowanych slotów, odczyt i oznaczenie użycia, reset użycia. `ExerciseGenerator`: identyfikatory/projekcje znaczeń i dane profilu/taksonomii → wyniki slotów; konsument nie konstruuje generatora. `AnswerEvaluator`: ćwiczenie i odpowiedzi → poprawność i zdanie, bez zapisu oceny FSRS.
- `ReviewScheduler`: kandydaci i terminy, kontrola stanu karty, formalna ocena i odczyt konfiguracji; `GrammarProfile`: profil i transakcyjna obserwacja; `GrammarTaxonomy`: węzły i projekcja. Kontrakt obsługujący formalną ocenę przyjmuje kontekst tej samej jednostki pracy, co zapis sesji. Kontrakty sesji nie ujawniają typu karty FSRS.
- `LearningSession`: overview, next, wybór cloze, wznowienie, odpowiedź, reset; port odpowiedzi przyjmuje identyfikator zdarzenia, pozycję, odpowiedzi, ocenę i liczbę pomyłek. Różne wejścia study i cloze zachowują swoje istniejące walidacje i wersjonowanie tokenów.
- `GenerationJobs`: dla każdego typu osobne operacje pobrania i atomowego przejęcia, utrwalenia postępu i wyniku oraz oznaczenia błędu. Koordynator wykonuje wywołanie generatora poza transakcją, a wynik zapisuje przez port właściwego właściciela. Timer jest adapterem cyklu życia i zamyka się podczas zamknięcia kontenera.

Przy ekstrakcji najpierw pokryć istniejącą operację testem rzeczywistych danych w tymczasowej bazie; następnie przenieść implementację bez zmiany zapytań lub kolejności i podłączyć konsumenta przez port. Dopiero po tym przenosić zapytania do repozytorium modułu. Nie dzielić atomowego zapisu na kilka niezależnych transakcji. Testy granic mają obejmować importy i użycie konkretnych pól Prisma, nie tylko obecność folderów. Dla każdej operacji podmiana implementacji ma obejmować wejście, wynik, błąd i ponowne żądanie, jeśli operacja jest idempotentna.

Proponowane miejsca początkowe: `src/lexical-senses/lexical-senses.service.ts` (katalog i zadania znaczeń), `src/cloze/cloze.service.ts` (sesja, wybór, worker i ocena), `src/exercise-generation/openai-exercise-generator.ts` (adapter AI; wcześniej w `cloze/`), `src/study/study.service.ts` (kolejka, study i reset), `src/fsrs/fsrs.service.ts` (FSRS), `src/profile/grammar-observations.ts` (profil), `src/features.module.ts` (składanie). Testy regresyjne: `tests/cloze-study.test.ts`, `tests/study-flow.test.ts`, `tests/fsrs-integration.test.ts`, `tests/lexical-sense-flow.test.ts`, `tests/grammar-observations.test.ts`, `tests/app-flow.test.ts`; kontrola każdej fazy obejmuje właściwe pliki oraz `npm run build`, a finał całą bramkę.

## Transakcje, kompatybilność i błędy

Zachować API, schemat bazy, lokalne identyfikatory, serializowane sesje, kolejki, stany zadań, zachowanie restartu i komunikaty. Przy formalnej odpowiedzi sprawdzenie aktualności, FSRS, obserwacja profilu, próby, użycie ćwiczenia i kursor są atomowe; powtórzenie eventId jest idempotentne. Utrwalenie nie aktualizuje FSRS ani profilu. Reset, współbieżne sesje i przerwanie workera nie mogą tworzyć częściowych zapisów ani osieroconych ćwiczeń. Wspólny kontekst jednostki pracy przekazywany jest przez port transakcji, nie przez globalny stan; zewnętrzne wywołanie AI nie wykonuje się w transakcji. Podmiana portu musi zachować semantykę jednostki pracy lub jawnie odrzucić nieobsługiwaną konfigurację.

Zmiany kodu są odwracalne etapami bez migracji danych. Błędy AI i niepoprawne starsze rekordy pozostają widoczne w dotychczasowym przepływie. Bez uruchamiania zapytań do prawdziwego AI ani modyfikacji danych użytkownika podczas testów.

## Stan realizacji

Wydzielono katalogi znaczeń i ćwiczeń, generatory, ocenę odpowiedzi, planowanie, profil, taksonomię, sesje oraz dwa wykonawce zleceń. Składanie i tokeny opisuje [dokumentacja modułów](../../../docs/moduly-funkcjonalne.md). Konsumenci korzystają z portów, a operacje atomowe przekazują wspólną jednostkę pracy. Przekrojowy tylko do odczytu model postępów stanowi opisany wyjątek infrastrukturalny; zmiana formatu kart wymaga zgodnych silników analizy i projekcji.

Testy podmieniają dostawców w kontenerze oraz sprawdzają granice, cykle, rollback, idempotencję, reset, restart i pełny przepływ na odizolowanej bazie. `npm test`: 89 testów; `npm run build`: poprawnie. W Safari sprawdzono odczyt ekranu opcji nauki; wpisywanie odpowiedzi i oceny sprawdzono w testach przeglądarkowych JSDOM, bez modyfikowania danych użytkownika. Wywołania OpenAI w testach były zastępowane kontrolowanymi odpowiedziami; nie testowano zewnętrznego API.

## Kryteria akceptacji

- [x] Wszystkie wskazane granice mają rzeczywiste funkcje i zdefiniowane kontrakty; odpowiedzialności nie pozostają w jednym dużym serwisie lub wyłącznie w nazwach.
- [x] Konsumenci nie korzystają z implementacji, tabel ani wewnętrznych typów innych modułów; wyjątki infrastruktury wyraźnie udokumentowane i testowane.
- [x] Każdy serwerowy port ma test uruchomienia konsumenta z alternatywną implementacją bez zmiany kodu konsumenta; reguły przeglądarki mają test kontraktu i integracyjny; test zależności wykrywa naruszenia granic.
- [x] Dotychczasowe API, dane i przepływy działają; testy obejmują odpowiedź formalną, utrwalenie, ponowienie, rollback, równoległość, reset, wznowienie i awarie generowania.
- [x] Pełne `npm test` i `npm run build` przechodzą; wynik przeglądu, ograniczenia i wyniki etapów zapisano w logu.

## Przegląd podejścia i źródła

Nest opisuje eksport tokenów i podmianę providerów w [Custom providers](https://docs.nestjs.com/fundamentals/custom-providers); samo wydzielenie klas nie dowodzi wymienności. [Refactoring](https://martinfowler.com/books/refactoring.html) wymaga zachowania zachowania, dlatego granice wprowadzamy przy działających testach i bez zmiany bazy. Alternatywy: mikroserwisy zwiększają koszt atomowych zapisów; same moduły Nest bez kontraktów nie rozwiązują zależności.

## Phasing i Implementation Plan

Każdy krok kończy się uruchomieniem wskazanych testów oraz budowaniem; w razie regresji poprawić przed kolejnym. Nie oznaczać kroku jako wykonanego na podstawie samego przeniesienia pliku.

### 1. Stan bazowy i kontrakty
1.1 Uruchomić istniejące testy i build, zanotować wyniki oraz zidentyfikować obecne importy, dostęp do tabel i granice transakcji. Kryterium: powtarzalny stan wyjściowy bez użycia danych użytkownika.
1.2 Zdefiniować publiczne kontrakty i tokeny modułów oraz jednostkę pracy; udokumentować właściciela każdej tabeli i dozwolone zależności. Kryterium: kompilacja, test kontraktów i brak cykli.

### 2. Czyste reguły i obliczenia
2.1 Wydzielić ocenę odpowiedzi z sesji i zasady informacji zwrotnej używane w przeglądarce; zachować obsługę luk i starych danych. Kryterium: testy poprawnej, błędnej, częściowej i wielowyrazowej odpowiedzi oraz nadpisania oceny.
2.2 Wydzielić planowanie FSRS, profil i taksonomię za publiczne kontrakty, z zachowaniem jednostki pracy i pełnego stanu karty. Kryterium: zamienny provider, test idempotencji, rollback i utrwalenia.

### 3. Katalogi i generowanie
3.1 Wydzielić katalog znaczeń od generowania i propozycji; przeprowadzić transakcyjne zatwierdzenie przez kontrakt katalogu. Kryterium: test propozycji, duplikatu, błędu i podmiany generatora.
3.2 Wydzielić katalog ćwiczeń i generator od sesji oraz oddzielić dostawcę AI i wejście generowania. Kryterium: test rotacji, zapisu czterech slotów, błędu i zamiennego generatora.
3.3 Wydzielić przetwarzanie zadań z serwisów sesji i katalogu. Kryterium: test przejęcia, restartu, ponowienia i usunięcia sesji w trakcie generowania.

### 4. Sesja, dostęp do danych i egzekwowanie granic
4.1 Zmienić sesję na koordynatora publicznych kontraktów; wyjąć bezpośredni dostęp do danych należących do innych modułów. Kryterium: pełny przepływ, współbieżność i rollback transakcji.
4.2 Podłączyć statystyki, symulację i pozostałe adaptery przez kontrakty; rozdzielić moduły Nest i publiczne eksporty. Kryterium: istniejące API oraz test podmiany każdej implementacji.
4.3 Dodać automatyczny test zabronionych importów i dostępu do danych; udokumentować zależności i sposób podmiany. Kryterium: test odrzuca przykładowe naruszenie i przechodzi dla projektu.

### 5. Końcowa weryfikacja
5.1 Przegląd diffu i testów względem wszystkich kryteriów; poprawić wykryte problemy.
5.2 Wykonać `npm test` oraz `npm run build`, odnotować wyniki i ograniczenia, przenieść specyfikację do `implemented/` wyłącznie po spełnieniu wszystkich kryteriów.
