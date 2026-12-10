# Gotowe ćwiczenia i stary błąd cloze

Data: 2026-12-10
Status: zakończono lokalnie
Cel: [używać gotowych ćwiczeń i nie przywracać nieaktualnych błędów](../specs/implemented/2026-12-10-cloze-wykorzystanie-gotowych-cwiczen.md).

Diagnoza: badany nieudany przydział penna powstał przed późniejszą oceną tego samego znaczenia, lecz był nadal uznawany za aktywny; w bazie są cztery ćwiczenia. Testy przed poprawką odtworzyły nieaktualny błąd i niepotrzebne generowanie po wykorzystaniu puli.

Działania: sprawdzanie migawek ocen odrzuca nieaktualne przydziały, bez zmiany zapisanej historii. Nieudany przydział bez nowszej oceny może skorzystać z gotowego ćwiczenia. Wybór nowego ćwiczenia i obsługa dawnych zleceń korzystają z zapisanych zadań także po wyczerpaniu puli, zachowując zasadę tego samego dnia. Przy samych nieprawidłowych zapisanych ćwiczeniach pokazywany jest błąd bez żądania AI.

Kontrole: kompilacja i 129/129 testów; przypadki starego błędu, wykorzystanej puli, nieudanego i oczekującego zlecenia oraz powtórki tego samego dnia. Baza użytkownika była czytana wyłącznie do odczytu. Nie uruchomiono portu 3000 ani nie wysłano żądania do OpenAI.

Wynik: po ponownym uruchomieniu serwera stary komunikat nie powinien wrócić; nowe zlecenia nie są tworzone przy dostępnych zapisanych ćwiczeniach.
