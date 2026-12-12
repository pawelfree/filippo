# Ściągnięcia w ćwiczeniach cloze

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: ograniczyć błędne łączenie przyimków i rodzajników oraz rozbieżności tłumaczenia w generowanych ćwiczeniach.
- Specyfikacja: [Włoskie ściągnięcia cloze](../specs/implemented/2026-12-12-wloskie-sciagniecia-cloze.md).
- Użytkownik autoryzował zmiany w skillu i aplikacji; wcześniejsze lokalne zmiany w rotacji ćwiczeń pozostają.
- Zaktualizowano globalny skill i instrukcje generatora w aplikacji: kontrola złożonego zdania, granic luk, obowiązkowych ściągnięć i zgodności znaczenia tłumaczenia.
- Dodano walidację pełnego złożonego zdania dla obowiązkowych połączeń przyimków i rodzajników, w tym elizji. Opcjonalne ściągnięcia nie są wymagane. Reguła nie weryfikuje ogólnej poprawności językowej ani równoważności semantycznej.
- Podniesiono wspólną rewizję walidacji; tło uwzględnia wcześniejsze wyniki jako oczekujące na sprawdzenie, aby nie generować przedwcześnie. Nie usuwano ćwiczeń ani historii.
- Odczyt przed wdrożeniem wykrył 4 błędne zdania z 382 dla znaczenia „dare voce a”. Po odświeżeniu walidacji w bazie było 377 poprawnych i 5 niepoprawnych łącznie; pozostały wynik może wynikać z innych reguł.
- Kontrole: 2 testy reguły, 54 testy generatora, przydziałów i generowania w tle, dodatkowy test generatora po dopisaniu weryfikacji wadliwego ściągnięcia; build i git diff --check poprawne. Jeden test uruchomienia workera wypisał błąd zamykanego klienta bazy, ale zestaw zakończył się wynikiem 54/54.
- Lokalny kontener przebudowano; GET /api/study/overview HTTP 200 i wykonał ponowną walidację. Wdrożenia chmurowego nie zmieniano.
