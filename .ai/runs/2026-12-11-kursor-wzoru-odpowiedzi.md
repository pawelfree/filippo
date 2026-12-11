# Czytelny wzór odpowiedzi i pozycja kursora

Data: 2026-12-11
Status: zakończono
Cel: poprawić pozycję kursora i delikatny szary wzór podczas przepisywania błędnej odpowiedzi.
Specyfikacja: [przepisanie odpowiedzi](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).
Ustalenie: odpowiedź i podpowiedź w nakładce są wyśrodkowane, a rzeczywisty kursor pustego pola znajduje się w środku; zastosowany odcień tekstu jest ciemny.
Działania: wyrównano pole i nakładkę do lewej krawędzi, z zachowaniem tego samego wewnętrznego odstępu; rozjaśniono niewpisany wzór tokenem systemu projektowego.
Weryfikacja: kompilacja systemu projektowego i 35 testów ekranu. W Safari sprawdzono na odizolowanym ćwiczeniu pusty wzór, wpisanie „ral” oraz zakończenie odpowiedzi: kursor przesuwa się za wpisem, a wynik pozostaje Again. Testową kartę i serwer zamknięto. Działającego kontenera nie przebudowano.
