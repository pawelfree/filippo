# Diagnoza przerwanego zadania generowania znaczeń

Data: 2026-12-17. Status: oczekiwanie na dane z produkcji.

Cel: ustalić przyczynę błędu pokazanego po wdrożeniu. Specyfikacja: [niezawodne zadania](../specs/2026-12-17-niezawodne-zadania-w-tle.md).

Komunikat pojawia się, gdy kod przejmuje ponownie zadanie o stanie `running`, bez zapisanego identyfikatora odpowiedzi, po wygaśnięciu lub bez dzierżawy. Sam komunikat nie wskazuje, co przerwało poprzednią próbę. Lokalnie nie jest dostępne narzędzie `gcloud` ani potwierdzony dostęp do logów produkcyjnych; nie odtworzono przyczyny. Nie zmieniano kodu. Następny krok: sprawdzić logi usługi `filippo-worker` w czasie utworzenia i wykonywania zadania, nie ponawiać płatnego zadania przed ustaleniem przyczyny.

Użytkownik pokazał log workera: pojedynczy POST o 20:55:21 z HTTP 204, bez widocznego wpisu błędu. Kod 204 potwierdza obsłużenie żądania, ale nie powodzenie zadania. Nie rozstrzyga też, jaki stan zadania worker zastał; potrzebne są logi aplikacji i pełne szczegóły tego żądania. Bez danych produkcyjnych nie zbudowano jeszcze pętli odtwarzającej rzeczywistą przyczynę.

Log aplikacji pokazuje POST tworzący zadanie o 20:55:21 i odpowiedź HTTP 202. Dodano test integracyjny obejmujący utworzenie zadania, publikację outbox i natychmiastowe wywołanie rzeczywistego workera z atrapami Cloud Tasks i OpenAI: test przeszedł na izolowanym Neon; łącznie 12/12 testów w pliku. Produkcyjnego objawu nie udało się odtworzyć, więc przyczyna nadal nieustalona. Należy sprawdzić pełny URL żądania workera i metadane rewizji, ewentualnie logi właściwej próby; kodu produkcyjnego nie zmieniono.

Pełny log workera potwierdził żądanie Cloud Tasks do `/internal/tasks/execute`, HTTP 204. Test na izolowanym Neon odtworzył identyczny komunikat po dostarczeniu zadania, które miało już stan `running`, brak responseId i brak aktywnej dzierżawy; przy tej próbie generator nie jest wywoływany. Nie ustalono, co ustawiło taki stan w produkcji ani czy faktycznie wywołanie dotyczy dokładnie tego identyfikatora. Do rozróżnienia pozostają: poprzednia rewizja aplikacji, inny wykonawca/próba lub błąd zapisu stanu. Należy sprawdzić rewizje i ruch aplikacji; unikać wnioskowania o przyczynie z samego komunikatu. Testy nie wywoływały rzeczywistego OpenAI.

## Ustalona przyczyna i działanie

Na komputerze działał od około sześciu godzin lokalny kontener `filippo-filippo-1`, uruchomiony przed zmianą kodu. Kontener korzystał z tego samego endpointu i tej samej bazy co sprawdzony rekord, a jego skompilowany kod uruchamiał stary zegar workera. Stary kod przejmował nowe zadania bez dzierżawy; przy zakończeniu bezwarunkowo nadpisywał ich stan. W logach tego kontenera w chwili zakończenia badanego zadania wystąpiła odpowiedź OpenAI. Nowy worker mógł zobaczyć jego zadanie `running` bez dzierżawy i oznaczyć je jako przerwane.

Odczyt bazy w trybie read-only wykazał, że badane zadanie ma obecnie stan `ready`, wynik i pięć propozycji, ale zachowuje kod oraz komunikat wcześniejszego błędu. Zatrzymano wyłącznie lokalny kontener `filippo-filippo-1`; potwierdzono `Running=false`, `RestartPolicy=unless-stopped`. Stan danych nie został zmieniony ręcznie. Przyczyna konfliktu jest potwierdzona kodem kontenera, bazą i korelacją czasową logów. Rzeczywiste przetworzenie nowego zadania wyłącznie przez Cloud Tasks wymaga jeszcze osobnego sprawdzenia. Testy integracyjne z atrapami pozostały zielone; dodano dwa testy pokazujące zwykłe dostarczenie i konkretny stan wywołujący komunikat.
