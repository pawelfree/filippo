# Reset rotacji ćwiczeń po Again

Data: 2027-01-01
Status: zakończony

Cel: zmienić rotację ćwiczeń tak, aby ocena Again zerowała postęp trzech dni dla bieżącego ćwiczenia.

Specyfikacja: [rotacja po Again](../specs/implemented/2027-01-01-reset-rotacji-cwiczen.md).

Ustalono: poprzedni kod liczył poprawność pierwszej próby dnia, nie ocenę; wybór i dostępność korzystają ze wspólnego zapytania. Użytkownik potwierdził, że dzień zaliczają Hard, Good i Easy.

Działania: zmieniono wspólne zapytanie dostępności i wyboru, dodano testy ocen, resetu i granic dnia, uaktualniono specyfikację oraz lekcje. Historia pozostaje bez zmian; postęp jest wyliczany z zapisanych ocen.

Weryfikacja: TypeScript bez błędów; 27 testów cloze na izolowanej gałęzi testowej Neon przeszło, w tym dwa dotyczące rotacji. Pierwsza próba testów w sandboxie nie miała dostępu DNS; ponowienie z dostępem do sieci przeszło.

Wynik: implementacja ukończona lokalnie; nie wdrażano aplikacji. Nierozwiązanych kwestii brak.
