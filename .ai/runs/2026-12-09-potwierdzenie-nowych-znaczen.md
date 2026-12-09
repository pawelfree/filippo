# Potwierdzenie przejścia do nowych znaczeń

Data: 2026-12-09
Status: zakończono

Cel: pytać o zgodę tylko przy przejściu z powtórek do nowych znaczeń.
Powiązana specyfikacja: [FSRS bez utrwaleń sesji](../specs/implemented/2026-12-09-fsrs-bez-utrwalen-sesji.md).
Działania: dodano pytanie z wyborem w interfejsie GOV.UK po zakończeniu powtórek. Zgoda rozpoczyna dalszą naukę; odmowa wraca do wyboru. Początek od nowych znaczeń nie pyta. Stan początku od powtórek jest zachowany przy odświeżeniu.
Kontrole: build, testy ekranu obejmujące zgodę, odmowę, start od nowych i odświeżenie; pełny zestaw 98/98. Użyto osobnej bazy i losowego portu testowego; serwera użytkownika nie uruchamiano ani nie zatrzymywano. Nie wykonano testu wizualnego.
Wynik: użytkownik decyduje o przejściu do nowych znaczeń.
