# Poprawa walidacji aspektu i ćwiczenia „stirarsi”

- Data: 2026-12-12
- Status: zakończony
- Cel: sprawdzać aspekty zapisane przy właściwym przypadku taksonomii i poprawić błędny identyfikator w wskazanym ćwiczeniu.
- Powiązanie: [poprzednia kontrola walidacji](../specs/implemented/2026-12-12-wloskie-sciagniecia-cloze.md).
- Walidator sprawdza aspekty wariantu oraz wybranego przypadku (rule_cases i normative_cases); nie dopuszcza aspektu innego lub niewybranego przypadku. Rewizja wynosi 3. Instrukcja generatora opisuje tę samą zasadę.
- Poprawiono tylko jeden wskazany rekord: błędne `PP-10},` na `PP-10`; zastosowano porównanie poprzedniej treści oraz kontrolę nowym walidatorem przed zapisem.
- Testy cloze-study: 10/10; kompilacja TypeScript oraz obrazu Docker przeszły. Aplikację uruchomiono lokalnie po stwierdzeniu braku aktywnego generowania.
- Odczyt aplikacji potwierdził brak ćwiczenia na liście strukturalnie błędnych i rewizję walidacji `3` po przeliczeniu. Bez wywołań AI i zmian zdania ani historii.
