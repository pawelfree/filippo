# Informacja zwrotna podczas wpisywania cloze i ocena FSRS

Status: active  
Created: 2026-12-09

Updated: 2026-12-09 — implementacja i automatyczne testy zakończone; pozostaje sprawdzenie na rzeczywistym ekranie dotykowym oraz z czytnikiem ekranu. Zobacz [run](../runs/2026-12-09-implement-cloze-feedback-fsrs.md).
Updated: 2026-12-09 — sąsiadujące luki pokazuje się jako jedno pole; zobacz [wdrożenie](../runs/2026-12-09-cloze-adjacent-gaps.md).
Updated: 2026-12-09 — utrwalenie ma wybór Again/OK; Again ponawia zadanie w sesji bez zmiany FSRS. Zobacz [wdrożenie](../runs/2026-12-09-cloze-repeat-reinforcement.md).

## Cel i problem

Uczeń rozwiązuje ćwiczenie cloze, widząc na bieżąco poprawność wpisywanych liter, a następnie potwierdza lub zmienia proponowaną ocenę FSRS. Obecnie aplikacja sprawdza odpowiedź dopiero po wysłaniu i automatycznie zapisuje Easy albo Again. Nowy przepływ ma uwzględniać pomyłki podczas pisania oraz świadomy wybór ucznia.

## Ustalone decyzje

- Dowolna liczba prób pierwszej litery całej odpowiedzi nie obniża oceny.
- Po pierwszym Enterze pokaż najlepiej pasującą poprawną odpowiedź; przy pustym wpisie pierwszy wariant z listy.

## Zamierzone zachowanie

- Podczas wpisywania litery poprawne są zielone, a błędne czerwone; po pierwszej czerwonej kolejne są czerwone, nawet gdy odpowiadają rozwiązaniu. Taki ciąg czerwonych liter jest jednym błędem. Po usunięciu błędnej litery i poprawieniu jej nowa pomyłka jest kolejnym błędem. Edycja odbywa się od końca; nie można poprawiać liter w środku odpowiedzi.
- Pierwsza litera całej odpowiedzi ma wyjątek od obniżania oceny. Dla wielu dopuszczalnych rozwiązań zielony oznacza dopasowanie do jednego z nich; kolejne litery muszą tworzyć spójny wariant.
- Pierwszy Enter kończy wpisywanie. Częściowa odpowiedź jest błędna. Przy formalnej próbie aplikacja pokazuje Again, Hard, Good i Easy; przy utrwaleniu tylko Again i OK. Uczeń może wybrać inną ocenę niż proponowana.
- Ostatecznie błędna lub częściowa odpowiedź proponuje Again. Poprawna odpowiedź bez błędów objętych licznikiem proponuje Easy; z jednym błędem Good, z większą liczbą Hard.
- Drugi Enter potwierdza proponowaną ocenę. Kliknięcie innej oceny natychmiast ją zapisuje. Aplikacja przechodzi do następnego znaczenia albo kończy sesję, jeśli nic więcej nie pozostało.
- Wybrana ocena jest podstawą aktualizacji FSRS z zachowaniem poniższych reguł kolejki i utrwaleń.

## Szczegółowe reguły i projekt

- Kolorowanie uwzględnia wielkość liter i znaki diakrytyczne, zgodnie z obecnym porównaniem. Wszystkie luki muszą pasować do jednego wspólnego klucza. Dopóki pasują do przynajmniej jednego spójnego wariantu, są zielone.
- Jeśli pierwszy znak jest błędny, czerwony ciąg obejmujący również znaki po pierwszej pozycji jest jedną pomyłką. Po jego usunięciu i poprawieniu nowy czerwony ciąg jest kolejną pomyłką. Licznik nie cofa się przy usuwaniu.
- Sąsiadujące luki, także oddzielone wyłącznie białymi znakami, tworzą jedno pole na pełne wyrażenie. Luki rozdzielone stałym tekstem mają osobne pola. Warianty porównuje się w całości, a zapis używa oryginalnych identyfikatorów luk. Kolejność pól jest kolejnością w zdaniu. Uczeń przechodzi do następnego pola klawiszem Tab lub dotknięciem; nie ma automatycznego przejścia zależnego od długości odpowiedzi. Aby poprawić wcześniejsze pole, trzeba usunąć późniejsze znaki. Wklejony tekst trafia do bieżącego pola i jest traktowany jako sekwencja kolejnych znaków. Wstawianie, zastępowanie i usuwanie w środku nie jest możliwe.
- Najbliższy wariant wyznacza najmniejsza suma odległości edycyjnych Levenshteina między odpowiadającymi sobie lukami, z uwzględnieniem wielkości liter i znaków. Remis rozstrzyga kolejność wariantów. To wybór wyświetlanego rozwiązania, nie rozszerzenie akceptowanych odpowiedzi.
- Stan ekranu: wpisywanie, wybór oceny, zapisywanie/przejście dalej. Przed wyborem oceny nie zapisuje się przeglądu FSRS ani nie przesuwa kursora. Przycisk ekranowy zastępuje pierwszy Enter na urządzeniach dotykowych; drugi Enter zatwierdza propozycję, a kliknięcie dowolnej oceny natychmiast ją zapisuje.
- Wybrana ocena i poprawność są odrębne. Użytkownik może wybrać dowolną dostępną ocenę po błędnej odpowiedzi. Formalna ocena Again powoduje utrwalenie; wybranie innej oceny nie tworzy utrwalenia z tego powodu. Utrwalenie pokazuje Again/OK (domyślnie Again dla błędnej, OK dla poprawnej odpowiedzi). Again przy utrwaleniu ponownie dodaje to samo ćwiczenie do sesji; OK je kończy. Utrwalenie nie tworzy kolejnej formalnej oceny FSRS.
- Odczyt danych dla bieżącego ćwiczenia może udostępnić jego klucze przeglądarce do kolorowania; jest to świadomy kompromis, a nie ochrona przed podejrzeniem odpowiedzi. Klucze nieprzydzielonych ćwiczeń pozostają niedostępne.
- Istniejący endpoint odpowiedzi przyjmuje wybraną ocenę i dane potrzebne do odtworzenia propozycji; serwer sprawdza poprawność pełnej odpowiedzi, zakres oceny i aktualną pozycję. W jednej transakcji zapisuje próbę, wybraną ocenę, stan FSRS i przesuwa kursor. Ten sam identyfikator i dane oznaczają bezpieczne ponowienie; inne dane to konflikt.
- Licznik pomyłek pochodzi z interakcji w przeglądarce, nie stanowi niezależnego dowodu serwera. Nie wymaga zapisu w bazie ani migracji historii. Wpis, licznik i wybór przed zapisem należy zachować po odświeżeniu; błąd sieci zachowuje wybór i pozwala ponowić ten sam identyfikator. Przejście dalej następuje dopiero po potwierdzonym zapisie. Równoległa karta z nieaktualną pozycją otrzymuje czytelny konflikt; jej wcześniejszy wybór pozostaje przypisany do starej pozycji i nie może zostać zastosowany do nowego ćwiczenia.

## Przykłady

- Dla `casa` wpis `ca`, potem `x` i `a` daje zielone `ca`, czerwone `xa` i jeden błąd. Usunięcie `xa`, wpisanie `s`, a potem błędnego `x` daje drugi błąd. Po poprawieniu całej odpowiedzi proponowane jest Hard.
- Wielokrotna pomyłka przy pierwszej literze, a potem `casa` bez innych błędów, daje Easy.
- Pusty wpis daje Again i pierwsze rozwiązanie. `cas` jest częściowe, daje Again i pokazuje najbliższe rozwiązanie `casa`.

## Zakres i kryteria akceptacji

Zakres obejmuje wprowadzanie i sprawdzanie odpowiedzi cloze, informację zwrotną oraz wybór i zapis oceny FSRS. Aktualizacja profilu gramatycznego jest poza zakresem.

- [ ] Podczas wpisywania widoczne jest kolorowanie zgodne z ustalonymi regułami.
- [ ] Częściowa i niepoprawna odpowiedź proponuje Again; poprawna proponuje ocenę wynikającą z uzgodnionego sposobu liczenia pomyłek.
- [ ] Uczeń może potwierdzić proponowaną ocenę lub wybrać inną; zatwierdzona ocena steruje przejściem dalej i aktualizacją FSRS.
- [ ] Mechanizm zachowuje poprawność sesji i nie zapisuje powtórnie tej samej oceny przy ponowieniu.
- [ ] Najbliższy wariant, remisy, wiele luk, wklejanie i usuwanie od końca działają zgodnie z opisem.
- [ ] Ponowienia, odświeżenie, błędy sieci i równoległe karty nie powodują utraty decyzji ani podwójnego zapisu.
- [ ] Działają klawiatura i obsługa dotykiem; stan poprawności jest dostępny także bez rozróżniania kolorów.

## 📋 Phasing i Implementation Plan

1. Dodać testowalną logikę wariantów, kolorowania, liczenia pomyłek i najbliższego rozwiązania; sprawdzić przykłady i przypadki brzegowe.
2. Zintegrować wpisywanie od końca, wiele luk oraz dostępność, zachowując działającą sesję.
3. Dodać wybór oceny i atomowy kontrakt serwera; zachować idempotencję, utrwalenia i odtwarzanie stanu.
4. Uruchomić testy odpowiedzi, FSRS i interfejsu oraz build; sprawdzić cały przebieg na klawiaturze i ekranie dotykowym.

## Źródła i ograniczenia

[Anki](https://docs.ankiweb.net/preferences.html) obsługuje Enter podczas powtórki. Według [opisu algorytmu FSRS](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm) Again oznacza porażkę, a Hard, Good i Easy sukces; świadomy wybór użytkownika może różnić się od automatycznej oceny odpowiedzi. Ta specyfikacja zastępuje wcześniejszą regułę automatycznego Easy/Again i osobnego przejścia po ocenie.

Powiązane: [nauka cloze](implemented/2026-11-03-cloze-study.md), [kolejka FSRS](implemented/2026-11-03-cloze-fsrs-queue.md).

## Open questions

Brak blokujących decyzji; pozostaje weryfikacja dostępności i obsługi dotykiem.
