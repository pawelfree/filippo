# Ustawienia paczki w administracji

Data: 2026-12-20. Status: ukończono lokalnie.

Cel: ograniczyć ustawienie do 50 znaczeń i przenieść je z ekranu Dzisiaj do administracji. [Specyfikacja](../specs/implemented/2026-12-20-ustawienia-paczki-limit.md).

Ustalenia i działania: przeniesiono formularz do ustawień administracji, z osobnym odczytem, zapisem i obsługą błędów; limit 50 obowiązuje w polu, API i bazie. Migracja obniża wcześniejsze ustawienie ponad 50, nie zmieniając już utworzonego planu dnia.

Kontrole: kompilacja, pełny zestaw 274/274 testów, test migracji z wcześniejszą wartością 75 na izolowanej bazie, kontrole design systemu oraz wizualna kontrola formularza i wpisania 99 w przeglądarce z fikcyjnymi danymi. Pierwsza wersja testu migracji używała niewłaściwego schematu; poprawiono test i ponowiono go pomyślnie. Zmiany pozostają lokalne; nie wykonano migracji produkcyjnej ani wdrożenia.
