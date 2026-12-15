# Diagnoza generowania „zelo” i „gentaglia”

Data: 2026-12-13
Status: zakończony — diagnoza
Cel: wyjaśnić przyczynę błędów generowania ćwiczeń w podanej paczce.

Odczyt historii z działającej aplikacji potwierdził cztery zgłoszone przez model niepowodzenia dla każdego znaczenia; pozostałych osiem znaczeń otrzymało ćwiczenia. Instrukcje generowania wymagają, by każda luka bezpośrednio testowała decyzję związaną z celem gramatycznym, i zalecają odrzucenie zadań, które tego nie spełniają. Generator zachowuje powody zwrócone przez model. Zgłoszenie nie wskazuje błędu sieci ani deterministycznego odrzucenia przez walidator.

Decyzja: nie osłabiano po cichu wymagań gramatycznych ani nie przypisywano oceny gramatycznej za zadania wyłącznie leksykalne. Dodanie takiego rodzaju zadań wymaga ustalenia zasad oceny i obsługi profilu; bez nich przyczyna pozostaje nierozwiązana. Worker ponawia znaczenia bez ćwiczeń w późniejszym cyklu.
