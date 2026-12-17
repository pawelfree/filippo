# Usunięcie ostrzeżeń testów

- Data: 2026-12-17
- Status: zakończony
- Cel: usunąć ostrzeżenia SSL i walidacji schematu bez osłabiania kontroli.
- Powiązana specyfikacja: [testy Neon](../specs/implemented/2026-12-11-testy-neon.md).
- Ustalenia: `pg` ostrzega o przyszłej zmianie interpretacji trybów SSL; Ajv zgłasza brak typów w warunkowych częściach schematu.
- Działania: jawnie ustawiono `verify-full` dla dotychczasowych aliasów w połączeniach testowych `pg`, z zachowaniem jawnego trybu kompatybilności libpq; dopisano typy obiektów w schemacie profilu i jego kopii dla skilla.
- Kontrole: `npm test` — 216 testów zaliczonych, w tym testy na odizolowanej bazie Neon; testy jednostkowe sprawdzają tryby SSL, inne parametry URL i ścisłą walidację schematu.
- Decyzje: pozostawiono komunikaty symulowanych błędów oraz komunikaty informacyjne, które nie są ostrzeżeniami.
- Nierozwiązane problemy: brak.
- Wynik: usunięto przyczyny dwóch zgłoszonych rodzajów ostrzeżeń bez wyłączenia kontroli.
