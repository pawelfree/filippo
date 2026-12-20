# Dzienna paczka nowych znaczeń

Data: 2026-12-20. Status: ukończono lokalnie.

Cel: wdrożyć ustawianą paczkę nowych znaczeń oraz serie ukończonych dni. [Specyfikacja](../specs/implemented/2026-12-20-dzienna-paczka-nowych-znaczen.md).

Ustalenia: próby nauki zapisują znaczenie, typ i dzień warszawski, ale nie przechowują historycznych dziennych celów. Nie odtwarzano dawnych paczek. Brak dziennej migawki skutkuje jawną informacją o niepełnej historii, zamiast zgadywania zerowej dostępności.

Działania: dodano migrację ustawienia z wartością 30 oraz zapis dziennych paczek. Dobór cloze stosuje paczkę; niedokończone znaczenia przechodzą na kolejne dni, a nowe cele obowiązują od następnego dnia. Zadanie uzgadniania workera zapisuje również migawki dni bez aktywności. Ekran Dzisiaj pokazuje postęp, cel i serie oraz pozwala zmieniać ustawienie. Reset usuwa paczki, zachowując ustawienie. Uwzględniono ukończone wcześniej tego dnia znaczenia, wznowienie, usunięcie znaczenia oraz spóźniony zapis z poprzedniego dnia.

Kontrole: `npm run build`, pełny zestaw 269/269 testów, dodatkowe testy wyświetlania i GOV.UK 12/12, wizualna kontrola ekranu na fikcyjnych danych, `git diff --check`. Migrację sprawdzono na odizolowanych schematach testowych. Zmiany pozostają lokalne; migracji produkcyjnej ani wdrożenia nie wykonano.
