# Ekran „Dzisiaj” i nawigacja aplikacji

Status: active
Created: 2026-12-09

Updated: 2026-12-21 — układ dwóch ekranów i pojedynczej głównej akcji zastąpiono [wspólnym ekranem nauki](implemented/2026-12-21-wspolny-ekran-nauki.md).
Updated: 2026-12-21 — pasek pozostaje widoczny przy przewijaniu, a menu rozwija się nad treścią; podgląd w przeglądarce oczekuje na dostępność hosta. Zobacz [przebieg](../runs/2026-12-21-staly-pasek-menu.md).
Updated: 2026-12-22 — usunięto powtórzony nagłówek „Nauka”; głównym nagłówkiem jest „Wybierz naukę”. Zobacz [przebieg](../runs/2026-12-22-zbedny-naglowek-nauka.md).

## Problem

Wejście do Filippo prowadzi do przeglądarki taksonomii, mimo że głównym zadaniem użytkownika jest nauka słów i wyrażeń. Nawigacja rozdziela powiązane funkcje na osobne ekrany.

## Zachowanie i zakres

Ekran „Dzisiaj” jest głównym wejściem, pokazuje gotowość powtórek, utrwaleń i nowych znaczeń, a także możliwość powrotu do sesji znanej w bieżącej przeglądarce. Zachowuje dostęp do istniejących ekranów. Priorytety akcji i niezależność nowych znaczeń od powtórek określa [specyfikacja kierunkowa](2026-12-09-aplikacja-nauki-architektura.md). Trwałe wyszukiwanie sesji po utracie danych przeglądarki należy do kolejnej fazy.

- Ekran główny pod `/` przedstawia liczniki `dueCount`, `reinforcementCount`, `newCount` i najbliższy termin. Odczyt `/api/today` składa dane z modułu nauki, liczbę znaczeń i stan sesji; dotychczasowe `/api/study/overview` pozostaje dostępne. Dawna taksonomia pozostaje pod `/taxonomy.html`.
- Jeśli przeglądarka ma zapisany identyfikator sesji, aplikacja sprawdza jego stan w istniejącym endpointzie. Dla niezakończonej, przygotowywanej lub przerwanej sesji pokazuje kontynuację. Przy błędzie sprawdzenia nie usuwa zapisanego stanu i nie zastępuje błędu zerem.
- Użytkownik może przejść do powtórek i nowych znaczeń osobno; rozpoczęcie korzysta z istniejącego ekranu cloze i jego walidacji. Powtórki nie blokują nowych znaczeń. Przy pustej bazie wyświetlany jest link do dodawania słów; przy materiale bez bieżących zadań termin kolejnej powtórki, jeśli jest znany.
- Na ekranie „Dzisiaj” jest jedna dostępna główna akcja: „Kontynuuj naukę”, gdy istnieje niezakończona sesja, w przeciwnym razie powtórki lub nowe znaczenia według priorytetu. Wybór nowej sesji pozostaje na ekranie nauki; nie usuwa automatycznie poprzedniej sesji i szkicu. Oczekujący zapis lub trwające przygotowanie blokuje rozpoczęcie nowej sesji z wyjaśnieniem.
- Nawigacja obejmuje „Dzisiaj”, „Nauka”, „Słownictwo”, „Postępy” i „Administrację”; istniejąca taksonomia pozostaje dostępna. Zgodnie z późniejszą decyzją użytkownika `study.html` jest przeglądem znaczeń, nie klasycznym widokiem oceniania; zobacz [przegląd](2026-12-09-przeglad-znaczen-administracja.md).
- „Nauka” jest bezpośrednim odnośnikiem do cloze, bez jednoelementowego podmenu.
- Historia zleceń generowania ćwiczeń jest dostępna w „Administracji” i nie pojawia się na ekranie nauki. Bieżące przygotowanie sesji, jego postęp i błędy są widoczne w sesji.
- W Słownictwie pozostaje zatwierdzanie lub odrzucanie propozycji znaczeń oraz informacja o trwającym generowaniu lub ostatnim błędzie. Historia zadań generowania znaczeń, filtrowanie i ponawianie błędów są dostępne w Administracji obok historii generowania ćwiczeń.
- Jeśli późniejsze zadanie zakończyło się dla identycznej całej paczki wejściowej, historia wcześniejszego błędu pozostaje widoczna, ale bez akcji ponowienia. Nie łączy się pojedynczych słów z różnych paczek w dowód przetworzenia całej paczki.
- Wykorzystaj podłączone komponenty i style GOV.UK bez rządowych oznaczeń; czytelne stany, klawiatura i małe ekrany są wymagane. Nie pokazuj danych pochodzących z prywatnej bazy w testach lub zrzutach.

## Kryteria akceptacji

- [x] Wejście do aplikacji pokazuje „Dzisiaj” i poprawne liczniki; błąd nie jest przedstawiany jako brak materiału.
- [x] Kontynuacja bieżącej sesji, powtórki i nowe znaczenia są dostępne zgodnie z regułami i priorytetami.
- [x] Pusta baza różni się od dnia bez materiału do nauki; istniejące ekrany i dane pozostają dostępne.
- [ ] Widok korzysta z GOV.UK Frontend, działa na komputerze i małym ekranie oraz zachowuje obsługę klawiaturą.

## Open questions

Brak blokujących decyzji projektowych w zakresie fazy 1; odzyskiwanie sesji z serwera jest osobną fazą.

## Implementation Plan

1. Dodać ekran główny, zachować przeglądarkę taksonomii pod osobnym adresem i ujednolicić nawigację.
2. Podłączyć liczniki, stany pusty/ukończony/błąd i kontynuację lokalnej sesji do istniejących API.
3. Przetestować zachowanie i dostępność na małym i dużym ekranie, uruchomić testy i build.
