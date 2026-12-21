# Forma podstawowa w ocenie cloze

Data: 2026-12-21  
Status: zakończony

Cel: pokazać i kopiować formę podstawową słowa lub wyrażenia przy polskim znaczeniu po rozwiązaniu ćwiczenia. Powiązane: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md) i [kopiowanie](../specs/implemented/2026-12-20-kopiowanie-odpowiedzi-cloze.md).

Działania: ustalono, że ekran składa wyrażenie z form użytych w lukach; forma słownikowa znajduje się w `LexicalSense.lexicalItem`.

Działania: dodano formę słownikową do odpowiedzi dla nowego i wznowionego przydziału; ekran pokazuje ją i kopiuje, a kopiowanie całego zdania zachowuje formy z luk. Dla starszej odpowiedzi bez formy słownikowej pozostawiono dotychczasowe wyświetlanie.

Kontrole: `npm run build` i `git diff --check` poprawne; 77 testów przydziałów, interfejsu i design systemu przeszło po uzyskaniu dostępu do testowej bazy i lokalnego serwera. Interfejs sprawdzono w testowym DOM, bez osobnej kontroli na urządzeniu.

Decyzja: kopiowanie przy wyrażeniu odpowiada widocznemu tekstowi. Nierozwiązane problemy: brak znanych. Wynik: zmiana zaimplementowana i sprawdzona.
