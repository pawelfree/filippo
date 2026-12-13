# Świadoma zmiana trybu

Data: 2026-12-13
Status: zakończony
Cel: wyeliminować samoczynne przełączanie nauki i powtórek. Specyfikacja: [tryby nauki](../specs/implemented/2026-12-13-swiadoma-zmiana-trybu-nauki.md).

Działania: rozdzielono wybór kolejki, zapisano trwały tryb i odmowę powtórek, dodano potwierdzenie w obu kierunkach oraz bezpieczne ponawianie starszych odpowiedzi.

Weryfikacja: build, pełne `npm test` 203/203, testy ekranu 41/41 po końcowej korekcie i kontrole design systemu. Rzeczywista przeglądarka niedostępna (host przeglądarki nie odpowiada); stany interfejsu sprawdzono w testach DOM.

Decyzje: odmowa powtórek pozwala kontynuować nowe bez ponownego pytania przy każdej odpowiedzi; gdy nowe się wyczerpią, pytanie wraca. Wynik: zmiana gotowa, bez wdrożenia.
