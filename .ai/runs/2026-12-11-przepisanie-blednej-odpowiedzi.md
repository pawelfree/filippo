# Przepisanie błędnej odpowiedzi

Data: 2026-12-11
Status: zakończono z ograniczeniem weryfikacji wizualnej
Cel: [wymagać przepisania poprawnej odpowiedzi po błędzie, zachowując ocenę Again](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).
Działania: sprawdzono istniejącą obsługę luk, odświeżenia, ostrzeżeń i zapisu FSRS.
Działania: dodano etap przepisania z szarym wzorem; zachowano oryginalną odpowiedź i ocenę Again oraz stan po odświeżeniu. Nie zmieniono danych użytkownika ani nie przebudowano jego kontenera.
Weryfikacja: kompilacja przeglądarki i systemu projektowego oraz 157 testów całego projektu. Dodatkowy test sprawdza blokadę wysłania przed przepisaniem, pierwotną odpowiedź, ocenę Again, kilka luk i wznowienie. Interfejs sprawdzono w testach DOM, bez wizualnego sprawdzenia w przeglądarce.
