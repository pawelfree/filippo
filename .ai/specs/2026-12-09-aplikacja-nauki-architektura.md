# Filippo jako spójna aplikacja nauki

Status: active
Created: 2026-12-09

## 📝 TLDR

Filippo ma prowadzić jedną osobę od otwarcia aplikacji do kontynuacji lub rozpoczęcia nauki słów i wyrażeń, a następnie do zakończenia sesji. Proponujemy ekran „Dzisiaj”, cztery obszary użytkowe i moduły z niewielkimi interfejsami, które stopniowo porządkują istniejące zachowanie. Dokument jest specyfikacją kierunkową: nie implementuje ekranów, nie zmienia zasad oceniania ani nie zastępuje szczegółowych specyfikacji przyszłych etapów.

## Problem i stan obecny

Użytkownik ma dostęp do dodawania słów, przeglądu znaczeń, osobnych ekranów „Nauka” i „Nauka cloze”, profilu, taksonomii, symulacji i statystyk. Ich osobne strony i podobnie ważne pozycje nawigacji nie prowadzą jednoznacznie od pytania „co mogę dziś zrobić?” do jednej sesji nauki. `src/app.module.ts` rejestruje większość serwisów w jednym module głównym; `ClozeService` łączy przygotowanie zadań, sesję, zapis odpowiedzi, kolejkę generowania i wywołanie AI.

Obecne dane są istotne: `LexicalSense` ma własną tożsamość; ćwiczenie i sesja są zapisane w SQLite; stan FSRS należy do znaczenia; `GrammarObservation` oddziela ocenę gramatyki od pamięci. Widok cloze przechowuje identyfikator bieżącej sesji i niedokończony wpis lokalnie w przeglądarce. `GET /api/cloze/sessions` zwraca historię zleceń generowania, a nie wszystkie niezakończone sesje. Dlatego nie wolno zakładać, że stan serwera już pozwala znaleźć dowolną sesję po utracie danych przeglądarki.

Źródła aktualnych zasad: [pojedyncza odpowiedź i profil](implemented/2026-12-09-single-answer-grammar-profile.md), [wybór powtórek i nowych znaczeń](implemented/2026-11-03-cloze-review-mode.md), [ocenianie cloze](2026-12-09-cloze-feedback-i-ocena-fsrs.md). Starszy opis merytoryczny zawiera także zastąpione założenia o alternatywnych odpowiedziach i diagnozie AI; nie przywracamy ich.

## Resolved assumptions (autonomous defaults)

| # | Kwestia | Przyjęta propozycja | Uzasadnienie |
| --- | --- | --- | --- |
| Q1 | Czy ekran główny i architektura mają osobne wdrożenia? | Jeden dokument kierunkowy; osobne specyfikacje i PR-y dla niezależnych etapów. | Użytkownik poprosił o wspólną wizję, lecz nawigację, trwałe wznowienie i porządkowanie modułów można dostarczyć oddzielnie. |
| Q2 | Co jest głównym ekranem? | „Dzisiaj”: najpierw wznowienie istniejącej sesji, potem należne powtórki, a przy ich braku nauka nowych znaczeń. | Najkrótsza droga do czynnej nauki; użytkownik zachowuje osobną możliwość wybrania nowych znaczeń. |
| Q3 | Nowy stos i migracja? | Zachować NestJS, TypeScript, SQLite/Prisma i istniejące dane; nie wprowadzać frameworka UI ani nowych usług bez osobnej decyzji. | Najmniejsza zmiana i możliwość wdrażania etapami. |
| Q4 | Jak traktować GOV.UK? | Używać uzgodnionego GOV.UK Frontend bez identyfikacji rządowej jako podstawy projektowania; integracja lokalna jest zależnością przed implementacją, nie częścią tego PR-a. | Lokalny `main` zawiera commit `f4478e7`, lecz bazowy `origin/main` z chwili przygotowania dokumentu go nie zawiera. |
| Q5 | Jak wybierać spośród kilku niezakończonych sesji? | Pokazać najnowszą możliwą do wznowienia; pozostałych nie usuwać. Przy identycznym czasie rozstrzyga stały porządek identyfikatorów. | Odwracalne zachowanie, bez automatycznego porzucania danych; wybór innych sesji pozostaje możliwy w szczegółowym projekcie. |

## 📝 Główny przepływ użytkownika

1. **Otwarcie:** użytkownik trafia na „Dzisiaj”. Jeśli odczyt danych trwa, widzi stan ładowania; przy błędzie widzi wyjaśnienie i ponowienie, bez pozorowania zera w licznikach.
2. **Priorytet akcji:** jeśli istnieje możliwa do wznowienia sesja, główna akcja to „Kontynuuj naukę”. W innym przypadku dla należnych powtórek lub utrwaleń główną akcją jest „Powtórz teraz”; jeśli ich nie ma, ale są nowe znaczenia — „Ucz się nowych”. Pusta baza prowadzi do dodania słów. Jeśli materiał istnieje, lecz nic nie jest obecnie do nauki, ekran informuje „Na teraz wszystko gotowe” i pokazuje `nextDueAt`, jeśli jest dostępny. Braku danych lub błędu nie uznaje się za pustą bazę. Niewykonane powtórki nie blokują świadomego rozpoczęcia nowych znaczeń.
3. **Przygotowanie:** powtórki/utrwalenia uruchamia się bez podawania liczby; dla nowych znaczeń użytkownik określa liczbę w obecnym zakresie 1–20. Jeśli brakuje ćwiczeń, widać przygotowanie i postęp. Niepowodzenie konkretnego znaczenia ma czytelną przyczynę i zgodne z istniejącymi regułami ponowienie; nie zastępujemy go niepowiązanym znaczeniem.
4. **Cloze:** użytkownik widzi polskie zdanie i włoski kontekst z lukami, wpisuje odpowiedź z informacją o literach i zatwierdza ją. Dla formalnej próby potwierdza proponowaną ocenę FSRS albo wybiera inną; przy utrwaleniu wybiera Again lub OK. Jedyny poprawny klucz, wyjątek pierwszej litery, sposób liczenia pomyłek i reguły profilu pozostają takie jak w aktualnych specyfikacjach.
5. **Przerwanie i powrót:** zapisane odpowiedzi i przypisane ćwiczenia pozostają w tej samej sesji. W tej samej przeglądarce zachowuje się niedokończony wpis i decyzję oczekującą na zapis, jednoznacznie przypisane do ID sesji i pozycji. Po utracie lokalnego stanu można wrócić do ostatniej **potwierdzonej** pozycji; niewysłanego tekstu nie wolno przedstawiać jako odzyskanego. Starszego oczekującego zapisu bez ID sesji nie wolno wysłać do odnalezionej innej sesji: należy go zachować i poinformować o konieczności rozstrzygnięcia. Konflikt drugiej karty pokazuje informację i aktualny stan, bez podwójnego zapisu.
6. **Koniec:** użytkownik widzi zakończenie, liczby przećwiczonych znaczeń i ewentualne braki przygotowania oraz może wrócić do „Dzisiaj” lub rozpocząć inną dostępną akcję. Nie sugerujemy, że wykonano wszystkie powtórki, jeśli pozostały należne.
7. **Brak materiału:** „Dodaj słowa” przyjmuje słowa i frazy, pokazuje istniejące znaczenia i propozycje AI, pozwala wybrać i zapisać osobne znaczenia, po czym wraca do nauki. Dostęp do zapisanych propozycji i błędów zadań pozostaje zachowany po restarcie.

## 📝 Struktura aplikacji i UI/UX

| Obszar | Zadanie użytkownika | Istniejące punkty wejścia / zachowanie |
| --- | --- | --- |
| **Dzisiaj** | Wiedzieć, co można zrobić teraz; kontynuować lub rozpocząć naukę. | Nowy ekran oparty na licznikach `/api/study/overview` i odczycie niezakończonej sesji. |
| **Nauka** | Wykonać powtórki, utrwalenia lub wybraną liczbę nowych znaczeń przez cloze. | `cloze.html`, bieżąca sesja i istniejące reguły. Zgodnie z późniejszą decyzją użytkownika `study.html` jest [przeglądem znaczeń](2026-12-09-przeglad-znaczen-administracja.md), bez alternatywnego oceniania. |
| **Słownictwo** | Dodać, zatwierdzić, przeszukać i edytować znaczenia. | `lexical-senses.html`, `generation-proposals.html`, `stored-lexical-senses.html`; propozycje i stan AI pozostają widoczne. |
| **Postępy** | Obejrzeć statystyki FSRS i profil gramatyczny. | `study-statistics.html`, `profile.html`; symulacja oraz taksonomia pozostają dostępne jako szczegółowe widoki. |

Nazwy i podział są proponowanymi etykietami dla przeglądu, nie zmianą słownika domeny. Na małym ekranie nawigacja pozostaje dostępna, a główna akcja i aktualny stan są widoczne bez znajomości identyfikatorów. Klawiatura i technologie wspomagające: widoczne skupienie, opisane pola, tekstowy status niezależny od koloru i przyciski dostępne także dotykowo. Podczas nauki nie zmieniać układu ani treści informacji zwrotnej bez szczegółowej specyfikacji.

## 📝 Architektura: moduły

Moduł ma jeden jawny interfejs, który opisuje dane wejściowe, wynik, ograniczenia i błędy. Interfejs ukrywa wewnętrzny podział plików; nie wprowadzamy abstrakcji wyłącznie po to, aby każdą klasę opakować kolejną klasą.

| Moduł | Odpowiedzialność i minimalny interfejs | Nie należy do niego |
| --- | --- | --- |
| **Aplikacja / Dzisiaj** | `getToday()` scala dostępność nauki, liczniki i stan wznowienia do modelu ekranu. Nie interpretuje kart ani ocen. | Wyznaczanie FSRS, zapisywanie odpowiedzi, wybór znaczeń. |
| **Słownictwo** | Sprawdzenie, utworzenie, przegląd i zmiana `LexicalSense`; obsługa propozycji i zleceń wraz z ich stanami. | Tworzenie kart FSRS i wybór kolejki. |
| **Ćwiczenia** | Odczyt i walidacja zapisanego cloze, przygotowanie braków i status generowania; zachowanie czterech miejsc na znaczenie i jednego klucza na ćwiczenie. | Naliczanie oceny użytkownika i rozstrzyganie czasu powtórki. |
| **Sesja nauki** | Rozpocznij/wznów, pokaż stan, zapisz formalną odpowiedź lub utrwalenie; zapewnij idempotentne przejście. | Bezpośrednie zależności UI od bazy, AI i biblioteki FSRS. |
| **Powtórki FSRS** | Wybierz należne/nowe znaczenia i zastosuj ocenę do karty `LexicalSense`. Jeden interfejs służy ekranowi Nauka i cloze. | Ocena gramatyki i generowanie zdań. |
| **Profil i taksonomia** | Odczyt taksonomii; zapis jednej obserwacji gramatycznej formalnej próby i odtworzenie profilu według obowiązujących wag. | Rozpoznawanie przyczyny błędu przez AI ani termin FSRS. |
| **Postępy** | Odczyt statystyk i symulacji ze spójnych danych nauki; odróżnienie wyników rzeczywistych od symulacji. | Zmiana historii i samodzielna aktualizacja profilu. |

Właściciel zapisu sesji koordynuje odpowiedź, ocenę FSRS i obserwację gramatyczną w **jednej transakcji SQLite**. Współpraca przez transakcyjny interfejs/adapter nie oznacza asynchronicznych zdarzeń ani osobnych commitów; istniejące `eventId`, kontrola pozycji i niepodwajanie zapisu pozostają niezmiennikami. Kolejka generowania jest asynchroniczna, ale nie uczestniczy w transakcji oceny. Wywołanie AI pozostaje adapterem przygotowania materiału, z obsługą przerwań i bez ujawniania klucza.

## 📝 Warstwy i dane

1. **Prezentacja:** strony, dostępność, komunikaty, nawigacja, lokalny niezapisany wpis; w przeglądarce nie ma bezpośredniego dostępu do SQLite ani klucza AI.
2. **Przypadki użycia:** operacje użytkownika, np. „pokaż dzisiejszy plan”, „rozpocznij powtórki”, „zapisz odpowiedź”; koordynują moduły i granice transakcji.
3. **Reguły domenowe:** dobór i tożsamość `LexicalSense`, kolejka, oceny i warunki obserwacji; odrębne FSRS i profil gramatyczny. Reguły nie znają HTML ani sposobu komunikacji z OpenAI.
4. **Infrastruktura:** Prisma/SQLite, odczyt profilu i taksonomii, klient OpenAI, zegar i transport HTTP. Adaptery są tworzone tam, gdzie jest realna potrzeba zastąpienia zależności lub sprawdzenia awarii; nie każdy moduł wymaga osobnego wzorca repozytorium.

Istniejące encje i tabele pozostają źródłem prawdy. Nie proponujemy nowej encji ani migracji danych dla ekranu „Dzisiaj”. `GrammarObservation` i bazowa migawka profilu pozostają zachowane; reset FSRS nie jest resetem profilu gramatycznego. Jeśli późniejszy etap wymaga zmiany modelu, musi mieć osobny plan migracji i odwrócenia oraz testy z kopią dotychczasowych danych. Nie usuwaj istniejących sesji przy wdrożeniu.

## 📝 Kontrakty i odzyskiwanie sesji

Istniejące publiczne adresy i endpointy pozostają dostępne w etapach przejściowych. Początkowa implementacja może udostępnić nowy odczyt, np. `GET /api/cloze/active-session`, zwracający `null` albo identyfikator, stan przygotowania (`queued`, `running`, `ready`, `failed`), datę aktualizacji i informacje potrzebne do kontynuacji. Odczyt nie tworzy ani nie usuwa sesji, nie pobiera rozwiązania nieprzydzielonego zadania i nie zastępuje istniejącej historii generowania. Dokładny kontrakt i testy równoległości należy zamknąć w osobnej specyfikacji tego etapu.

Odczyt liczy niewykonany materiał i utrwalenia z trwałej listy sesji oraz kursora, nie z liczby unikalnych `LexicalSense` lub samego pola `status=ready`: sesja może zawierać wielokrotne utrwalenia, pominięte ćwiczenia i zakończony kursor. „Najbardziej aktualna” oznacza największe `updatedAt`, następnie stabilny porządek ID; błędne lub usunięte rekordy nie mogą być po cichu przedstawione jako gotowe. Przy utraconym wpisie z przeglądarki należy o tym powiedzieć i pokazać ostatnią potwierdzoną pozycję. W czasie przygotowania lub przy częściowej awarii aplikacja nie uruchamia drugiego zadania AI bez jawnego ponowienia zgodnego z obecnym limitem.

Jeżeli najnowsza niezakończona sesja jest `failed`, ma pierwszeństwo przed starszą gotową i pokazuje powód oraz możliwe działania; starsza nie jest usuwana. Zgodnie z obecnym `retryMissing` ponowienie braków jest możliwe tylko dla sesji `ready`/`failed` z brakami i bez zapisanej próby. Po rozpoczęciu nauki pokaż drogę do dokończenia dostępnych zadań, a braki wrócą w nowej sesji; nie proponuj niedostępnego ponowienia. Jeżeli nie ma zadania możliwego do dokończenia i nie można ponowić generowania, pokaż stan blokady i powrót do „Dzisiaj”, zachowując historię i bez automatycznego tworzenia sesji.

Istniejące równoległe sesje mogą zawierać to samo znaczenie. Aktualna kontrola kursora i `eventId` chroni przed ponowieniem w jednej sesji, ale sama nie rozstrzyga ważności formalnego przydziału w dwóch różnych sesjach. Przed przyjęciem formalnej odpowiedzi wznowionej sesji należy w tej samej transakcji ponownie sprawdzić, czy inna sesja nie zapisała późniejszej formalnej oceny tego znaczenia od czasu wyboru. Przy takim konflikcie nie zapisuj kolejnej oceny ani obserwacji, nie usuwaj starej sesji i pokaż, że jej przydział jest nieaktualny; użytkownik może wrócić do „Dzisiaj” i rozpocząć aktualną kolejkę. Dla wznowienia utrwalenia zachowaj jego własne reguły i nie twórz formalnej oceny. Szczegółowa specyfikacja fazy 2 określi bezpieczną granicę czasu i identyfikator przydziału dla starych sesji oraz zachowanie po cofnięciu/resetowaniu stanu.

## 📝 Błędy, zgodność i granice

- **Brak połączenia lub AI:** wcześniej zapisane ćwiczenia mogą być używane zgodnie z kolejką; brakujące pokazują stan i błąd. Retry nie duplikuje ocen ani zadań.
- **Restart/odświeżenie:** istniejąca sesja i zapisane oceny pozostają dostępne; niezapisany lokalny tekst jest możliwy do wznowienia tylko tam, gdzie przetrwał stan przeglądarki.
- **Jednoczesne karty:** wynik jednej prezentacji jest zapisany najwyżej raz; nieaktualna karta dostaje konflikt i nie przenosi odpowiedzi do kolejnego zadania.
- **Wadliwe ćwiczenie:** zachowujemy dotychczasową obsługę i historię. Wycofywanie zadań i korekta ocen są oddzielnymi funkcjami, nie wymaganiem tego projektu.
- **Migracja interfejsu:** dotychczasowe adresy i API działają podczas kolejnych etapów. Przywrócenie poprzedniego widoku nie cofa ani nie powiela danych; wszelkie późniejsze migracje schematu wymagają osobnego sprawdzenia kopii i planu przywrócenia.
- **Prywatność:** dane i klucz AI pozostają po stronie serwera. Projekt nie wprowadza kont, synchronizacji, telemetrii, płatności, udostępniania ani nowej usługi zewnętrznej.

## Kryteria akceptacji

- [x] Na „Dzisiaj” użytkownik rozpoznaje dostępne powtórki, utrwalenia i nowe znaczenia oraz widzi właściwą główną akcję dla każdego stanu.
- [ ] Po przerwaniu wraca do tej samej sesji bez ponownego naliczania ocen; utraconego lokalnego wpisu aplikacja nie udaje odzyskanego.
- [x] Powtórki i nowe znaczenia pozostają oddzielnymi akcjami, a rozpoczęcie nowych nie usuwa oczekujących powtórek.
- [x] Formalna próba, FSRS i profil gramatyczny zachowują obecne wagi, transakcyjność i idempotencję; powtórne Again przy utrwaleniu wraca w tej samej sesji bez kolejnej oceny FSRS lub gramatyki.
- [ ] Użytkownik może dodać znaczenie, odczytać istniejące propozycje, wykonać sesję i obejrzeć postępy; obecne dane i dotychczasowe adresy dostępne.
- [ ] Stan pusty, generowanie, awaria AI, częściowy brak zadań, utrata sieci i równoległa karta są opisane i pokryte testami właściwych etapów.
- [x] Dwie różne sesje z tym samym formalnym przydziałem nie naliczają go dwukrotnie po wznowieniu starszej; użytkownik widzi konflikt, a historia i obie sesje pozostają zachowane.
- [x] Ponawiana odpowiedź po utracie sieci jest związana z pierwotną sesją i pozycją; stary lokalny zapis bez ID nie trafia do innej sesji.
- [x] Pusta baza i brak materiału należnego obecnie są rozróżniane; przy przyszłej powtórce pokazuje się jej termin. Przerwane generowanie ma czytelne i rzeczywiście dostępne akcje.
- [ ] Granice i odpowiedzialności modułów są egzekwowane przez ich interfejsy i testy; zmiana wewnętrznej implementacji jednego modułu nie wymaga zmiany innych ekranów.
- [ ] Widoki działają na telefonie i komputerze z klawiaturą i czytnikiem; po wdrożeniu GOV.UK stosowane są jego dostępne komponenty z identyfikacją Filippo.

## 📋 Phasing i Implementation Plan

Każda faza jest osobnym zakresem wdrożenia. Przed implementacją doprecyzuj właściwy kontrakt, zwłaszcza zasady sesji i brakujące ekrany, w osobnej specyfikacji; każda faza zachowuje działającą aplikację.

### Faza 1 — ekran startowy i nawigacja

1. Uzgodnić osobny projekt „Dzisiaj” z warunkami akcji i stanami ładowania/błędu; zapewnić dostęp do obecnych ekranów.
2. Dodać widok korzystający z istniejących liczników; ręczne wznowienie bieżącej sesji w tej samej przeglądarce pozostawić oparte na dotychczasowym stanie, bez twierdzenia, że działa po utracie lokalnego identyfikatora.
3. Zweryfikować stany pusty/powtórki/nowe, nawigację, dostępność i zgodność widoków z design systemem. Zależność GOV.UK musi najpierw znaleźć się w bazie wdrożenia.

### Faza 2 — trwałe odnajdywanie i wznowienie sesji

4. Osobno określić kontrakt i kryteria odczytu aktywnej sesji, w tym wiele sesji, przerwane generowanie, brakujące zadania, utrwalenia oraz zachowanie po utracie localStorage.
5. Dodać odczyt i podłączyć akcję „Kontynuuj”; nie zmieniać historii zleceń generowania. Udokumentować przejście ze starszych sesji.
6. Przetestować restart, utratę lokalnego stanu, powtórzenie HTTP, przełączenie sesji przy oczekującym zapisie i migrację starego localStorage, konkurencyjne karty, dwie różne sesje z tym samym znaczeniem, `failed` przed starszą gotową oraz koniec sesji z niezakończonymi utrwaleniami.

### Faza 3 — granice modułów bez zmiany reguł

7. Wydzielić interfejsy słownictwa, przygotowania ćwiczeń i nauki wokół istniejących zachowań; przenieść po jednym przepływie za każdym razem, z testami na ich interfejsach.
8. Utrzymać transakcję odpowiedzi, FSRS i obserwacji gramatycznej w jednym punkcie koordynacji; porównać przed/po stan kart, prób, obserwacji i terminów na kopii bazy.
9. Ograniczyć moduł główny do składania modułów Nest; sprawdzić start kontenera i stare endpointy. Nie dodawać osobnych pakietów lub adapterów bez rzeczywistej potrzeby.

### Faza 4 — dopracowanie pozostałych obszarów

10. Uporządkować dostęp do słownictwa i postępów, zachowując istniejące propozycje, statystyki i symulację; ewentualne nowe funkcje specyfikować osobno.
11. Przejść cały cykl od dodania znaczenia do późniejszej powtórki na kontrolowanych danych, zweryfikować faktyczne generowanie AI oddzielnie oraz sprawdzić telefon, klawiaturę i dostępność.

## Porównanie i uzasadnienie

[Anki pokazuje oddzielnie materiał nowy, uczony i należny oraz punkt rozpoczęcia nauki](https://docs.ankiweb.net/manual/studying); wykorzystujemy czytelny przegląd, lecz nie dodajemy talii ani synchronizacji. [NestJS opisuje moduły z jawnymi importami i eksportami](https://docs.nestjs.com/modules); wykorzystujemy je do ukrycia odpowiedzialności, lecz nie tworzymy globalnych serwisów dla wygody. [Anki opisuje przywracanie danych i ograniczenia lokalnych kopii](https://docs.ankiweb.net/manual/backups); tutaj zachowanie istniejących danych jest wymagane, natomiast nowy system kopii zapasowych jest osobnym zakresem.

## Weryfikacja projektu

Projekt powstał na podstawie kodu i specyfikacji w `origin/main` oraz rozmowy z użytkownikiem. Nie zweryfikowano rzeczywistego wywołania OpenAI ani ergonomii z użytkownikami. Mockupy i aktualne zrzuty nie zostały przygotowane: w odizolowanym worktree brakuje `.ai/qa/test-env.json`, chociaż deskryptor przeglądarki istnieje. Specyfikacja nie stwierdza, że projektowane zachowanie już działa.
