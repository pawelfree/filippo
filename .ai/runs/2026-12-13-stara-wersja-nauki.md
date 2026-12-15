# Uruchomiona wersja nauki

Data: 2026-12-13
Status: zakończony
Cel: ustalić, dlaczego przejście z powtórek na nowe nadal następuje bez pytania. Powiązana [specyfikacja](../specs/implemented/2026-12-13-swiadoma-zmiana-trybu-nauki.md).

Odtworzenie: skrypt pobrany z lokalnego serwera nie zawiera trwałego trybu ani potwierdzenia powtórek; zawiera dawny wybór `all`. Lokalny build zawiera poprawkę. Kontener działa od 18 godzin i nie zawiera bieżącego obrazu.

Przed restartem liczba zadań generowania w stanie queued/running wynosiła zero. Wykonano `docker compose up -d --build`; kontener działa. SHA-256 skryptu pobranego z lokalnego serwera jest identyczny z `dist/browser/cloze.js`. Poprawka jest dostępna po odświeżeniu strony; nie wykonano ocen w rzeczywistej bazie.

Wynik: działający serwer korzysta z nowej wersji. Nierozstrzygnięte: zawartość już otwartej karty do czasu jej odświeżenia.
