# Usunięcie komunikatu o błędnej odpowiedzi

Data: 2026-12-18
Status: zakończony

Cel: usunąć zbędny komunikat przesuwający ćwiczenie po błędnej odpowiedzi. Powiązana specyfikacja: [przepisywanie odpowiedzi](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).

Działania: usunięcie komunikatu z karty i statusu, zachowanie przepisywania i informacji o nieudanej próbie jego zatwierdzenia.

Weryfikacja: build przeglądarkowy i design systemu zakończony; 46 testów ekranu cloze i zasobów GOV.UK przeszło, w tym sprawdzenie braku komunikatu i dalszego przepisywania. Pierwsze uruchomienie testu serwera zablokował sandbox; ponowienie poza sandboxem powiodło się. Nie sprawdzono widoku w rzeczywistej przeglądarce.

Wynik: zbędny komunikat nie zajmuje miejsca po błędnej odpowiedzi ani po wznowieniu etapu przepisywania. Nierozwiązane kwestie: brak.
