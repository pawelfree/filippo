# Przegląd znaczeń i administracja nauką

Status: active
Created: 2026-12-09

## Problem i zachowanie

Klasyczny widok `study.html` duplikuje naukę cloze i zawiera czynności administracyjne. Powinien umożliwiać przegląd wszystkich zapisanych znaczeń, a nie wystawiać ocen FSRS. Zachowuje swój adres. Użytkownik może wyszukiwać i przechodzić między stronami, zobaczyć objaśnienia i dostępne szczegóły znaczenia; odczyt nie zmienia historii ani kart.

Przegląd zachowuje zakres informacji poprzedniego widoku: część mowy, język i wersję zapisu, objaśnienia, polskie odpowiedniki, użycie, przykłady wraz z pochodzeniem i źródłami oraz dane źródłowe wraz z zakresem potwierdzenia. Starsze częściowe zapisy pokazują dostępne informacje.

Po pokazaniu pozycji widoczne są wyjaśnienia po włosku i po polsku; pozostałe informacje znajdują się w domyślnie zwiniętej sekcji „Dodatkowe informacje” tej pozycji.

W administracji znajdują się osobne akcje „Wyczyść postęp nauki” oraz „Wyczyść użycie ćwiczeń cloze”. Obie wymagają potwierdzenia, pokazują rezultat lub błąd i zachowują dotychczasowe granice danych. Reset postępu unieważnia sesje i czyści lokalny oczekujący zapis klasycznej nauki; reset użycia nie zmienia ocen ani odpowiedzi.

Na życzenie użytkownika z 2026-12-13 przegląd obejmuje również edycję i usuwanie znaczeń; nawigacja prowadzi do jednego ekranu „Znaczenia”. Stary adres zapisanych znaczeń przekierowuje do tego ekranu.

## Kryteria akceptacji

- [x] Wspólny ekran pozwala edytować i usuwać wpisy oraz zachowuje szczegóły i obsługę starszych rekordów.
- [x] `study.html` przegląda zapisane znaczenia bez przycisków ocen, wyboru kolejki i zapisu prób; wyszukiwanie i stronicowanie działają.
- [x] Nawigacja opisuje ekran jako przegląd znaczeń, a nie klasyczną naukę.
- [x] Obie akcje czyszczenia są dostępne w administracji, wymagają potwierdzenia i wykonują właściwy endpoint.
- [x] Historia generowania, dane i działanie cloze oraz granice obu resetów pozostają zachowane.
- [x] Sprawdzone stany puste, błędy i odmowa potwierdzenia; testy i build przechodzą.

## Open questions

Brak blokujących pytań; przegląd wykorzystuje istniejącą listę znaczeń i nie zmienia bazy.

## Wdrożenie i weryfikacja

Wersja kodu i testy są gotowe. Działający serwer zwraca pełne szczegóły, a układ wyjaśnień i dodatkowych informacji sprawdzono w Safari.
