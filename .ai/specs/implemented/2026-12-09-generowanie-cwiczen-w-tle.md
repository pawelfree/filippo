# Generowanie ćwiczeń w tle

Status: implemented
Implemented: 2026-12-09 — moduł tła, odzyskiwanie i powiadomienia; migracja i testy zakończone.
Created: 2026-12-09

## Problem
Uczeń czeka na generowanie AI po wybraniu znaczenia. Ćwiczenia należy przygotowywać wcześniej.

## Zachowanie
Osobny moduł przy starcie i następnie co 30 minut znajduje wszystkie znaczenia bez żadnych ćwiczeń i generuje ich zestawy, grupując najwyżej 10 znaczeń w pojedynczym żądaniu. Przetwarza paczki kolejno aż do wyczerpania potrzeb. Używa istniejącego generatora, profilu i kontroli jakości. Przy błędzie zapisuje zdarzenie, sygnalizuje je nieblokującym powiadomieniem oraz ponawia w następnym cyklu, bez ciasnej pętli ponowień. Zlecenia i ich postęp pozostają w historii administracyjnej. Identyfikator asynchronicznego żądania AI jest trwale zapisywany; po restarcie proces wznawia jego odczyt. Jeśli identyfikator nie został utrwalony lub zdalny wynik jest nieosiągalny, zlecenie zostaje zakończone i brakujące znaczenia generuje się ponownie. Nie tworzyć duplikatów ćwiczeń po równoległym zakończeniu innego zlecenia. Nie ingerować w działający serwer użytkownika.

## Zakres
Generator i jego trwała kolejka, wznowienie OpenAI, wyświetlenie krótkiego nieblokującego powiadomienia na ekranach aplikacji, historia, testy i migracja. Zachować bezpieczeństwo i stan dotychczasowych zleceń.

## Kryteria
- [x] Start oraz 30-minutowe cykle, paczki najwyżej 10 znaczeń bez ćwiczeń, pełne przejście kolejki.
- [x] Trwałe identyfikatory OpenAI i odzyskanie wyniku po restarcie; brak ID lub nieosiągalny wynik powoduje bezpieczne ponowienie.
- [x] Błędy i częściowe wyniki zapisane w historii; nieblokujące powiadomienia; kolejny cykl ponawia niezaspokojone znaczenia.
- [x] Nie powstają duplikaty zapisanych ćwiczeń przy równoległym zakończeniu zleceń i zachowano funkcjonalność nauki.
- [x] Kompilacja, migracja, testy integracyjne; bez zmiany danych użytkownika podczas testów.

## Otwarte pytania
Brak blokujących: w sytuacji trwałego błędu kolejna próba nastąpi w cyklu 30-minutowym, aby uniknąć intensywnych ponowień i kosztów.
