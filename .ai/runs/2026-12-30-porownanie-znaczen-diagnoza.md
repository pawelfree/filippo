# Diagnoza porównywania znaczeń

Data: 2026-12-30
Status: przerwane na prośbę użytkownika

Cel: sprawdzić zgłoszenie, że po dodaniu innego hasła ponowna propozycja pierwszego może ominąć pytanie o podobne znaczenie.
Powiązana specyfikacja: [import znaczeń](../specs/implemented/2026-10-25-lexical-sense-import.md).

Działania: sprawdzono przepływ i istniejące testy. Poproszono o przykład rzeczywistego hasła. Następny krok: zbudować odtwarzalny test zgłoszonej sekwencji.

Sprawdzenia: lokalna sekwencja A → B → podobne A w katalogu zwraca wymaganie potwierdzenia. Dla zapisanego „viziare” odtworzono porównanie pięciu kolejnych rekordów z wcześniejszymi; każdy zwraca wymaganie potwierdzenia. To nie dowodzi, co widział użytkownik w chwili historycznego zapisu. Sprawdzono także zapisy „vizioso”.

Ograniczenia: jak dotąd nie odtworzono pominięcia pytania. Potrzebne doprecyzowanie, czy chodzi o kolejne znaczenia „viziare”, czy porównanie z „vizioso”. Dalsza diagnoza została przerwana na prośbę użytkownika. Nie zmieniono kodu ani danych aplikacji.
