# Diagnoza zmiennego działania Entera w cloze

- Data: 2026-12-25
- Status: zakończony
- Cel: ustalić, dlaczego po wpisaniu błędnej ostatniej litery Enter działa różnie.
- Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md); [wymagane przepisanie](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).
- Działania: porównano logikę kolorowania, sprawdzania kompletności, zatwierdzenia i zapisu; wykonano dwa tymczasowe testy ekranu w jsdom, następnie usunięto test.
- Kontrole: `node --import tsx --test tests/.tmp-enter-diagnosis.test.ts` — 2/2; dla rozwiązania `casa` wpis `cax` oznacza ostatni znak na czerwono, a zatwierdzenie oznacza cały wpis i pozostaje w etapie wpisywania; `casx` oznacza ostatni znak na czerwono, a zatwierdzenie przełącza bez ostrzeżenia do korekty. W żadnym z przypadków pierwsze zatwierdzenie nie utworzyło oczekującej wysyłki. Test symuluje submit, nie fizyczne naciśnięcie klawisza.
- Wynik: `isIncomplete` sprawdza długość każdego pola względem pierwszego rozwiązania, niezależnie od czerwonego znaku. Przy pełnej długości lub dłuższym wpisie ostrzeżenie jest pomijane, przy krótszym się pojawia. W wielu polach wystarczy dowolne krótsze pole. Po ostrzeżeniu drugie zatwierdzenie bez edycji przechodzi do korekty; edycja resetuje ostrzeżenie. To odpowiada zapisanej specyfikacji, ale daje różne zachowanie dla widocznie błędnych wpisów.
- Decyzja: diagnoza bez zmiany zachowania.
- Nierozstrzygnięte: bez przykładu z sesji użytkownika nie można wykluczyć innej przyczyny obserwowanego zachowania, w szczególności wpływu konkretnej klawiatury.
