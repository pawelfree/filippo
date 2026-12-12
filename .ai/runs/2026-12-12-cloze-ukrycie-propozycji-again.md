# Ukrycie zbędnej propozycji oceny

Data: 2026-12-12  
Status: zakończono

Cel: po błędnej odpowiedzi nie pokazywać propozycji oceny, gdy dostępne jest tylko Again. Powiązane: [przepisanie błędnej odpowiedzi](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md), [oceny cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Wynik: ukryto propozycję oceny przy błędnej odpowiedzi i dostosowano komunikat przejścia dalej, także po wznowieniu. Przy poprawnej odpowiedzi propozycja pozostaje widoczna. Oceny i przycisk Again bez zmian.

Kontrole: kompilacja, 37 testów ekranu oraz testy GOV.UK; po sprawdzeniu braku aktywnych generacji przebudowano kontener i potwierdzono aktualny skrypt przez HTTP. Weryfikacja widoku w JSDOM; host rzeczywistej przeglądarki był wcześniej niedostępny w tej sesji.
