# Wycofanie automatycznego uzupełniania

Data: 2026-12-10
Status: zakończono
Cel: przywrócić generowanie w tle wyłącznie dla znaczeń bez ćwiczeń, na polecenie użytkownika.

Działania: wycofano wyszukiwanie niepełnych zestawów, przekazywanie zapisanych ćwiczeń generatorowi i uzupełnianie istniejących pozycji. Zachowano regułę ponownego sprawdzenia bazy przed zapisem oraz zmiany dotyczące doboru celów i walidacji identyfikatorów. Oznaczono poprzednią specyfikację jako [wycofaną](../specs/archive/2026-12-10-uzupelnianie-cwiczen.md).

Kontrole: kompilacja, 119/119 testów, w tym test potwierdzający brak ponownego generowania dla częściowej paczki. Nie uruchomiono aplikacji ani portu 3000 i nie wysłano żądania do OpenAI.

Wynik: nowe cykle wybierają tylko znaczenia bez zapisanych ćwiczeń.
