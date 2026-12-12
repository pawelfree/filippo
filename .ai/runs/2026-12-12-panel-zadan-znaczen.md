# Panel zadań generowania znaczeń

- Data: 2026-12-12
- Status: wdrożono lokalnie; oczekuje weryfikacji wizualnej
- Cel: identyfikatory z podglądem słów i ograniczenie panelu do 20 najnowszych zadań.
- Specyfikacja: [Panel zadań znaczeń](../specs/2026-12-12-panel-zadan-znaczen.md).
- Istniejące API pozostaje pełne: inny ekran korzysta z jego listy aktywnych zadań.
- Wyświetlane są najnowsze 20 zleceń i liczniki dla tego zestawu; API nadal zwraca pełną listę do innych ekranów i ustalania powiązań ponowień.
- Dodano identyfikator z pełną wartością w atrybucie title, skrótem po 10 znakach oraz natywne okno z listą słów; odświeżanie zachowuje okno i fokus.
- Weryfikacja: 9 testów panelu i odświeżania, 4 testy panelu ćwiczeń oraz 2 testy GOV.UK przeszły; kompilacja stylów i git diff --check poprawne. Pierwsza próba testu GOV.UK nie miała dostępu do lokalnego portu w sandboxie; ponowienie z dostępem przeszło.
- Przed lokalnym restartem nie było aktywnych zleceń. Kontener przebudowany; HTML, skrypt i CSS nowego panelu zwracają HTTP 200.
- Wizualna kontrola nie została wykonana: host przeglądarki jest niedostępny. Następny krok: sprawdzić okno, układ i klawiaturę w rzeczywistej przeglądarce na szerokim i wąskim ekranie.
