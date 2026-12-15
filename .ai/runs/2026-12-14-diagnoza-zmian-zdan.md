# Diagnoza zmian zdań

Data: 2026-12-14
Status: zakończony
Cel: sprawdzić w historii bazy, czy zdania zmieniają się przed trzema poprawnymi dniami.
Specyfikacja: [trwałe konteksty](../specs/implemented/2026-12-12-trwale-konteksty-cloze.md).
Działania: odczytano historię prób, bieżące znaczniki użycia i oczekujące przydziały; bez zmian w bazie.
Wyniki: 30 zmian kontekstu od 13 grudnia dotyczyło poprzednich odpowiedzi z 10–12 grudnia, przy braku aktualnych znaczników użycia starych ćwiczeń. Wcześniejszy dziennik wdrożenia dokumentuje reset znaczników przed uruchomieniem reguły. Dla par kolejnych odpowiedzi zaczynających się 13 grudnia lub później: 59 razy ten sam kontekst, zero zmian. Stan bazy jest dynamiczny. Istnieją oczekujące przydziały bez zapisanej następnej odpowiedzi, więc historia odpowiedzi nie dowodzi wszystkich przypadków wyświetlenia.
Decyzje: nie zmieniano danych ani kodu; obserwacje nie potwierdzają błędu w bieżącym cyklu.
Nierozwiązane: bez konkretnego przykładu nie można ocenić niezatwierdzonego wyświetlenia ani możliwej zmiany treści tego samego ćwiczenia.
