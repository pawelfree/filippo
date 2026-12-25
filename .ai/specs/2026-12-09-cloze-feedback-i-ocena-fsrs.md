# Informacja zwrotna podczas wpisywania cloze i ocena FSRS

Status: active  
Created: 2026-12-09

Updated: 2026-12-09 — implementacja i automatyczne testy zakończone; pozostaje sprawdzenie na rzeczywistym ekranie dotykowym oraz z czytnikiem ekranu. Zobacz [run](../runs/2026-12-09-implement-cloze-feedback-fsrs.md).
Updated: 2026-12-09 — sąsiadujące luki pokazuje się jako jedno pole; zobacz [wdrożenie](../runs/2026-12-09-cloze-adjacent-gaps.md).
Updated: 2026-12-09 — zasady utrwalania i sesji zastąpiono przez [naukę wyłącznie według FSRS](implemented/2026-12-09-fsrs-bez-utrwalen-sesji.md).
Updated: 2026-12-09 — utrwalenie ma wybór Again/OK; Again ponawia zadanie w sesji bez zmiany FSRS. Zobacz [wdrożenie](../runs/2026-12-09-cloze-repeat-reinforcement.md).
Updated: 2026-12-09 — reguły wielu wariantów i najbliższego wariantu zastąpiono jednym kluczem odpowiedzi oraz aktualizacją profilu zgodnie z [nową specyfikacją](implemented/2026-12-09-single-answer-grammar-profile.md).

Updated: 2026-12-10 — pierwsze zatwierdzenie niepustej niepełnej odpowiedzi oznacza cały wpis na czerwono i liczy się raz jako pomyłka; drugie bez zmiany przechodzi do ocen. Każda zmiana tekstu przywraca zwykłe kolorowanie i ponownie uruchamia ten mechanizm. Zobacz [run](../runs/2026-12-10-niepelna-odpowiedz-cloze.md).

Updated: 2026-12-11 — przejście do ocen po błędnej odpowiedzi zastąpiono wymaganym przepisaniem poprawnej odpowiedzi; pierwotny wynik pozostaje Again. Szczegóły: [przepisanie odpowiedzi](implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).

Updated: 2026-12-12 — przy błędnej odpowiedzi, gdy dostępne jest tylko Again, nie pokazuje się napisu o proponowanej ocenie; przy poprawnej odpowiedzi propozycja pozostaje widoczna. Zobacz [run](../runs/2026-12-12-cloze-ukrycie-propozycji-again.md).

Updated: 2026-12-12 — powyższą zasadę wyświetlania zastąpiono: napis o proponowanej ocenie usunięto zawsze. Wyliczona ocena nadal wyróżnia przycisk i jest zatwierdzana klawiszem Enter. Zobacz [run](../runs/2026-12-12-usuniecie-napisu-oceny-cloze.md).

Updated: 2026-12-15 — poprawna odpowiedź z proponowaną oceną Easy jest automatycznie zapisywana i przechodzi do następnego ćwiczenia; dla pozostałych ocen pozostaje ręczny wybór. Zobacz [run](../runs/2026-12-15-automatyczne-oceny-cloze.md).

Updated: 2026-12-18 — zmniejszono odstępy ramek w mobilnym aktywnym ćwiczeniu; kontrola wizualna pozostaje otwarta. Zobacz [run](../runs/2026-12-18-mobilne-odstepy-cloze.md).

Updated: 2026-12-21 — po odpowiedzi pokazuje się samo poprawne wyrażenie i polskie objaśnienie zamiast całego zdania; ikona kopiowania wyrażenia znajduje się przed nim. [Przebieg](../runs/2026-12-21-wyrazenie-i-kopiowanie-cloze.md).

Updated: 2026-12-21 — zmniejszono wewnętrzne i zewnętrzne odstępy pola odpowiedzi oraz usunięto początkowy odstęp ikony kopiowania wyrażenia; zobacz [przebieg](../runs/2026-12-21-odstepy-pola-cloze.md).

Updated: 2026-12-21 — usunięto komunikat „Naciśnij Again lub Enter, aby przejść dalej”; przycisk i Enter nadal zatwierdzają ocenę. Zobacz [przebieg](../runs/2026-12-21-usuniecie-komunikatu-again.md).

Updated: 2026-12-21 — przy polskim znaczeniu wyświetla się forma podstawowa ze słownika zamiast odmienionej formy z luk. Zobacz [przebieg](../runs/2026-12-21-forma-podstawowa-cloze.md).

Updated: 2026-12-25 — pierwsze zatwierdzenie każdej niepustej błędnej odpowiedzi ostrzega i pozostawia wpis do edycji, niezależnie od długości. Szczegóły: [ostrzeżenie błędnej odpowiedzi](implemented/2026-12-25-ostrzezenie-blednej-odpowiedzi.md).

## Cel i problem

Uczeń rozwiązuje ćwiczenie cloze, widząc na bieżąco poprawność wpisywanych liter, a następnie potwierdza lub zmienia proponowaną ocenę FSRS. Obecnie aplikacja sprawdza odpowiedź dopiero po wysłaniu i automatycznie zapisuje Easy albo Again. Nowy przepływ ma uwzględniać pomyłki podczas pisania oraz świadomy wybór ucznia.

## Ustalone decyzje

- Dowolna liczba prób pierwszej litery całej odpowiedzi nie obniża oceny.
- Po zatwierdzeniu kompletnej odpowiedzi albo ponownym zatwierdzeniu niepełnej pokaż jedyną poprawną odpowiedź.

## Zamierzone zachowanie

- Podczas wpisywania litery poprawne są zielone, a błędne czerwone; po pierwszej czerwonej kolejne są czerwone, nawet gdy odpowiadają rozwiązaniu. Taki ciąg czerwonych liter jest jednym błędem. Po usunięciu błędnej litery i poprawieniu jej nowa pomyłka jest kolejnym błędem. Edycja odbywa się od końca; nie można poprawiać liter w środku odpowiedzi.
- Pierwsza litera całej odpowiedzi ma wyjątek od obniżania oceny. Zielony oznacza dopasowanie do jedynej poprawnej odpowiedzi.
- Pusta odpowiedź od razu przechodzi do oceny z propozycją Again. Pierwsze zatwierdzenie niepustej niepełnej odpowiedzi dodaje jedną pomyłkę i oznacza cały wpis jako błędny, pozostawiając go do edycji; dalsza edycja i kolejne ostrzeżenia dla tego wpisu nie dodają tej pomyłki ponownie; następne zatwierdzenie bez zmiany kończy wpisywanie. Zmiana tekstu usuwa ostrzeżenie i następne zatwierdzenie ponownie sprawdza kompletność. Częściowa odpowiedź skierowana do oceny jest błędna. Przy formalnej próbie aplikacja pokazuje Again, Hard, Good i Easy; przy utrwaleniu tylko Again i OK. Uczeń może wybrać inną ocenę niż proponowana.
- Ostatecznie błędna lub częściowa odpowiedź proponuje Again. Poprawna odpowiedź bez błędów objętych licznikiem proponuje Easy; z jednym błędem Good, z większą liczbą Hard.
- Enter na etapie ocen potwierdza proponowaną ocenę. Kliknięcie innej oceny natychmiast ją zapisuje. Aplikacja przechodzi do następnego znaczenia albo kończy sesję, jeśli nic więcej nie pozostało.
- Wybrana ocena jest podstawą aktualizacji FSRS z zachowaniem poniższych reguł kolejki i utrwaleń.

## Szczegółowe reguły i projekt

- Kolorowanie uwzględnia wielkość liter i znaki diakrytyczne, zgodnie z obecnym porównaniem. Wszystkie luki muszą pasować do jedynego klucza.
- Jeśli pierwszy znak jest błędny, czerwony ciąg obejmujący również znaki po pierwszej pozycji jest jedną pomyłką. Po jego usunięciu i poprawieniu nowy czerwony ciąg jest kolejną pomyłką. Licznik nie cofa się przy usuwaniu.
- Sąsiadujące luki, także oddzielone wyłącznie białymi znakami, tworzą jedno pole na pełne wyrażenie. Luki rozdzielone stałym tekstem mają osobne pola. Warianty porównuje się w całości, a zapis używa oryginalnych identyfikatorów luk. Kolejność pól jest kolejnością w zdaniu. Uczeń przechodzi do następnego pola klawiszem Tab lub dotknięciem; nie ma automatycznego przejścia zależnego od długości odpowiedzi. Aby poprawić wcześniejsze pole, trzeba usunąć późniejsze znaki. Wklejony tekst trafia do bieżącego pola i jest traktowany jako sekwencja kolejnych znaków. Wstawianie, zastępowanie i usuwanie w środku nie jest możliwe.
- Po zakończeniu wpisywania poprawna odpowiedź oceniona na Easy jest zapisywana automatycznie. Przy innych ocenach pokazuje się jedyne poprawne rozwiązanie i wybór oceny.
- Stan ekranu: wpisywanie, opcjonalny wybór oceny, zapisywanie/przejście dalej. Ocena Easy jest zapisywana automatycznie, pozostałe wymagają wyboru. Przycisk ekranowy zastępuje Enter na urządzeniach dotykowych; Enter na etapie ocen zatwierdza propozycję, a kliknięcie dowolnej oceny natychmiast ją zapisuje.
- Wybrana ocena i poprawność są odrębne. Użytkownik może wybrać dowolną dostępną ocenę po błędnej odpowiedzi. Formalna ocena Again powoduje utrwalenie; wybranie innej oceny nie tworzy utrwalenia z tego powodu. Utrwalenie pokazuje Again/OK (domyślnie Again dla błędnej, OK dla poprawnej odpowiedzi). Again przy utrwaleniu ponownie dodaje to samo ćwiczenie do sesji; OK je kończy. Utrwalenie nie tworzy kolejnej formalnej oceny FSRS.
- Odczyt danych dla bieżącego ćwiczenia może udostępnić jego klucze przeglądarce do kolorowania; jest to świadomy kompromis, a nie ochrona przed podejrzeniem odpowiedzi. Klucze nieprzydzielonych ćwiczeń pozostają niedostępne.
- Istniejący endpoint odpowiedzi przyjmuje wybraną ocenę i dane potrzebne do odtworzenia propozycji; serwer sprawdza poprawność pełnej odpowiedzi, zakres oceny i aktualną pozycję. W jednej transakcji zapisuje próbę, wybraną ocenę, stan FSRS i przesuwa kursor. Ten sam identyfikator i dane oznaczają bezpieczne ponowienie; inne dane to konflikt.
- Licznik pomyłek pochodzi z interakcji w przeglądarce, nie stanowi niezależnego dowodu serwera. Nie wymaga zapisu w bazie ani migracji historii. Wpis, licznik i wybór przed zapisem należy zachować po odświeżeniu; błąd sieci zachowuje wybór i pozwala ponowić ten sam identyfikator. Przejście dalej następuje dopiero po potwierdzonym zapisie. Równoległa karta z nieaktualną pozycją otrzymuje czytelny konflikt; jej wcześniejszy wybór pozostaje przypisany do starej pozycji i nie może zostać zastosowany do nowego ćwiczenia.

## Przykłady

- Dla `casa` wpis `ca`, potem `x` i `a` daje zielone `ca`, czerwone `xa` i jeden błąd. Usunięcie `xa`, wpisanie `s`, a potem błędnego `x` daje drugi błąd. Po poprawieniu całej odpowiedzi proponowane jest Hard.
- Wielokrotna pomyłka przy pierwszej literze, a potem `casa` bez innych błędów, daje Easy.
- Pusty wpis od razu proponuje Again. `cas` najpierw wywołuje ostrzeżenie o niepełnej odpowiedzi; ponowne zatwierdzenie bez edycji proponuje Again i pokazuje rozwiązanie `casa`.

## Zakres i kryteria akceptacji

Zakres obejmuje wprowadzanie i sprawdzanie odpowiedzi cloze, informację zwrotną oraz wybór i zapis oceny FSRS. Aktualizacja profilu gramatycznego jest poza zakresem.

- [ ] Podczas wpisywania widoczne jest kolorowanie zgodne z ustalonymi regułami.
- [ ] Częściowa i niepoprawna odpowiedź proponuje Again; poprawna proponuje ocenę wynikającą z uzgodnionego sposobu liczenia pomyłek.
- [ ] Uczeń może potwierdzić proponowaną ocenę lub wybrać inną; zatwierdzona ocena steruje przejściem dalej i aktualizacją FSRS.
- [ ] Mechanizm zachowuje poprawność sesji i nie zapisuje powtórnie tej samej oceny przy ponowieniu.
- [ ] Jedyna odpowiedź, wiele luk, wklejanie i usuwanie od końca działają zgodnie z opisem.
- [ ] Ponowienia, odświeżenie, błędy sieci i równoległe karty nie powodują utraty decyzji ani podwójnego zapisu.
- [ ] Działają klawiatura i obsługa dotykiem; stan poprawności jest dostępny także bez rozróżniania kolorów.

## 📋 Phasing i Implementation Plan

1. Dodać testowalną logikę odpowiedzi, kolorowania i liczenia pomyłek; sprawdzić przykłady i przypadki brzegowe.
2. Zintegrować wpisywanie od końca, wiele luk oraz dostępność, zachowując działającą sesję.
3. Dodać wybór oceny i atomowy kontrakt serwera; zachować idempotencję, utrwalenia i odtwarzanie stanu.
4. Uruchomić testy odpowiedzi, FSRS i interfejsu oraz build; sprawdzić cały przebieg na klawiaturze i ekranie dotykowym.

## Źródła i ograniczenia

[Anki](https://docs.ankiweb.net/preferences.html) obsługuje Enter podczas powtórki. Według [opisu algorytmu FSRS](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm) Again oznacza porażkę, a Hard, Good i Easy sukces; świadomy wybór użytkownika może różnić się od automatycznej oceny odpowiedzi. Ta specyfikacja zastępuje wcześniejszą regułę automatycznego Easy/Again i osobnego przejścia po ocenie.

Powiązane: [nauka cloze](implemented/2026-11-03-cloze-study.md), [kolejka FSRS](implemented/2026-11-03-cloze-fsrs-queue.md).

## Open questions

Brak blokujących decyzji; pozostaje weryfikacja dostępności i obsługi dotykiem.
