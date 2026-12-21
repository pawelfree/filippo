# Analiza profilu gramatycznego

- Data: 2026-12-21
- Status: zakończona
- Cel: ocenić działanie profilu i doboru ćwiczeń.
- Powiązane specyfikacje: [profil](../specs/implemented/2026-12-09-single-answer-grammar-profile.md), [trwałe konteksty](../specs/implemented/2026-12-12-trwale-konteksty-cloze.md), [ćwiczenia słownikowe](../specs/implemented/2026-12-17-cwiczenia-wylacznie-slownikowe.md).
- Działania: prześledzono aktualizację profilu, generator, dobór i ocenianie, oraz odczytano zbiorcze statystyki skonfigurowanej bazy bez treści odpowiedzi.
- Wyniki: 865 obserwacji w 43 wariantach z 348; 631 negatywnych, z czego 211 dla poprawnych ostatecznych odpowiedzi po pomyłkach. 3051 ćwiczeń, w tym 709 oznaczonych jako wyłącznie słownikowe. Dane są migawką, nie dowodzą rodzaju błędów ani faktycznej skuteczności nauki.
- Ustalenia: profil przekazywany jest generatorowi, lecz wybór gotowego zadania opiera się na historii i kolejności, a nie aktualnym profilu. Pomyłki wpisywania przypisywane są celowi gramatycznemu; brak rozróżnienia błędów słownictwa i gramatyki. Oceny kolejnych dni tego samego ćwiczenia są osobnymi obserwacjami. Baza profilu ma 348 wariantów bez pierwotnych obserwacji; poziom B1 jest ręczny.
- Kontrole: `node scripts/run-tests.cjs tests/grammar-observations.test.ts` (1/1); `node scripts/run-tests.cjs tests/cloze-study.test.ts` (10/10). Serwer lokalny na porcie 3000 niedostępny; odczyt bazy wykonano poza sandboxem po błędzie DNS.
- Decyzja: analiza bez zmian w działaniu aplikacji. Brak konkretnego przykładu niepożądanego ćwiczenia wyklucza ustalenie jego indywidualnej przyczyny. Nie oceniano reprezentatywnej próbki treści ćwiczeń ani dydaktycznej skuteczności.
- Wynik: wskazano ograniczenia projektu, ocenę skali danych i zalecane kierunki dalszej pracy.

## Uzupełnienie: przyczyny małego pokrycia

- Odczytano zagregowany rozkład zapisanych celów i pozycji bez treści odpowiedzi. Spośród 348 wariantów 73 występują w aktualnie zapisanych ćwiczeniach, 43 mają obserwacje, a 30 występuje w ćwiczeniach bez obserwacji. 275 wariantów nie występuje jako główny cel żadnego z aktualnie zapisanych ćwiczeń.
- Dwa najczęstsze cele to liczba rzeczownika (634 zapisane zadania, 231 obserwacji) i zgoda przymiotnika (613 zadań, 268 obserwacji). Razem 499 z 865 obserwacji. Pięć najczęstszych celów obejmuje 644 obserwacje.
- W historii 1681 prób dotyczyło 376 istniejących ćwiczeń i 300 znaczeń. Spośród tych 376 ćwiczeń 298 znajduje się na pozycji 1, 66 na pozycji 2, 12 na pozycji 3, 0 na pozycji 4. To migawka aktualnie istniejących ćwiczeń; starsze usunięte rekordy mogą nie zostać uwzględnione.
- Taksonomia składni zdania złożonego: 52 warianty, z czego jeden występuje w zapisanych ćwiczeniach i ma obserwację. Trzy kategorie nie mają żadnego wygenerowanego celu: modalność, tworzenie słów, pragmatyka.
- Przyczyny strukturalne: generator wiąże lukę z uczonym znaczeniem i główny cel z decyzją bezpośrednio sprawdzaną odpowiedzią; dobiera cztery zadania dla znaczenia, dopuszczając powtórzenie celu. Nie ma gwarancji globalnego rozkładu ani liczbowego planu pokrycia. Obserwacja dotyczy tylko głównego celu; tekst zdania sam w sobie nie stanowi dowodu pozostałych struktur. Algorytm utrzymuje poprzednie zadanie przez trzy poprawne dni, a potem wybiera pierwsze niewykorzystane według pozycji.
- Ograniczenia: liczebności nie dowodzą, że każdy brakujący wariant da się naturalnie sprawdzić w obecnym formacie ani jaka część rozkładu wynika z doboru słownictwa, a jaka z preferencji modelu. Pozycje i statystyki obejmują całą dostępną historię, niekoniecznie podzbiór 600 ćwiczeń wskazany przez użytkownika.

## Daty generowania

- Zbadano zbiorcze daty aktualnie zapisanych zadań i prób. Koncentracja nie ogranicza się do najstarszych zadań: 20 grudnia zapisano 567 ćwiczeń z 18 różnymi celami gramatycznymi, z czego 189 dotyczyło dwóch najczęstszych celów, a 228 było wyłącznie słownikowych. 19 grudnia zapisano 528 ćwiczeń z 20 celami, z czego 104 dla tych dwóch celów i 325 wyłącznie słownikowych. Stan na moment odczytu 21 grudnia: 120 ćwiczeń, 11 celów.
- 20 grudnia 54 z 174 prób dotyczyły nadal istniejących ćwiczeń utworzonych ponad 7 dni wcześniej; część nowszych zadań także jest wykonywana. Data rekordu nie musi być datą faktycznego wygenerowania treści, jeśli była później poprawiana; zestaw obejmuje aktualnie istniejące rekordy.
- Wniosek: stare zadania mogą opóźniać dostęp do innych wariantów, ale same dane nie wskazują, by upływ czasu automatycznie rozwiązał problem różnorodności.

## Liczba obserwacji i hipoteza niedostatecznej pewności

- Z 43 wariantów z obserwacjami: 12 ma jedną, 8 ma 2–4, 9 ma 5–9, 14 ma co najmniej 10. Po uwzględnieniu wag 31 wariantów ma efektywną sumę poniżej 10; przy skali profilu 10 oznacza to confidence poniżej 0,5.
- Dwa najczęstsze warianty mają odpowiednio 268 obserwacji (suma wag 251,5; 107 zadań) i 231 obserwacji (220,5; 104 zadania), a obliczana pewność wynosi około 96%. To miara ilości ważonych danych, nie obiektywnej wiarygodności, szczególnie przy powtórkach i błędach pisania. Wagi pozytywne/negatywne wynoszą odpowiednio 56/195,5 i 80/140,5.
- Instrukcja generatora faworyzuje zarówno warianty słabe, jak i niepewne, nie ustala jednak deterministycznego progu. Hipoteza, że słabe wyniki podtrzymują ich generowanie, jest prawdopodobna, ale bez porównania generacji przy kontrolowanej zmianie profilu nie została dowiedziona. Dla najczęstszych wariantów przyczyną nie jest mała liczba obserwacji według samego modelu.

## Analiza koncentracji wewnątrz zestawów

- W 754 kompletnych zapisanych zestawach po cztery ćwiczenia 228 zestawów (30,2%) ma we wszystkich czterech zadaniach ten sam główny cel: liczbę rzeczownika albo zgodę przymiotnika. W 277 zestawach przynajmniej trzy zadania mają jeden z tych dwóch celów. Liczby opisują bieżącą pulę, nie dowodzą historycznej daty powstania treści ani wyłącznego wpływu profilu.
- Przykłady: `consueto` — cztery odmiany przymiotnika i cztery razy cel zgody; `crinale` — cztery formy rzeczownika i cztery razy liczba; `immenso` — cztery formy przymiotnika i cztery razy zgoda. Każda luka dotyczy ćwiczonego słowa, co bezpośrednio ogranicza dostępne cele, niezależnie od innych konstrukcji obecnych w zdaniu.
- Generator może powtarzać ten sam cel zgodnie z instrukcją, jeśli cel jest naturalny; w dodatkowej instrukcji aplikacji ponowne użycie tego samego poprawnego celu jest nawet preferowane wobec pustego miejsca. Walidator sprawdza poprawność struktury i identyfikatorów, nie wymusza różnorodności. Ćwiczenie zasila profil wyłącznie celem głównym. Zapis i rotacja utrwalają ten rozkład.
- Nie można z tych obserwacji wyznaczyć, jaka część koncentracji jest skutkiem słabości w aktualnym profilu, a jaka części mowy i instrukcji: do rozdzielenia tych wpływów potrzebne byłoby porównanie generacji z kontrolowaną zmianą profilu.
