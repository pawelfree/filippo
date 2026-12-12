# Automatyczna poprawa weryfikowanych ćwiczeń

Status: implemented  
Data: 2026-12-12

## Problem i oczekiwane działanie
Weryfikacja wymaga ręcznego uruchomienia poprawy każdego wykrytego problemu. Po rozpoczęciu weryfikacji system sam poprawia niezaakceptowane ćwiczenia, najwyżej trzy razy, i ponownie je ocenia. Po wyczerpaniu prób nierozstrzygnięte ćwiczenia pozostają do ręcznej akceptacji lub usunięcia.

## Zakres i kryteria akceptacji
- [x] Automatycznie obsługiwane są istniejące uwagi, błędy struktury i nowe wyniki weryfikacji; próby i wyniki pozostają trwałe.
- [x] Po sukcesie poprawa kończy się, po trzech nieudanych próbach widoczna jest decyzja; błędnej struktury nie można zaakceptować.
- [x] Zatrzymanie i ponowne uruchomienie zachowuje postęp; błędy techniczne są widoczne i nie powodują nieograniczonych ponowień.
- [x] Zachowane są ochrona aktywnych przydziałów i historia usuwanych ćwiczeń.
- [x] Przepływ i jego przypadki graniczne mają odpowiednie testy.

## Otwarte pytania
Brak.

Wdrożono 2026-12-12: kryteria spełniono i sprawdzono w testach z kontrolowanym AI oraz bazą testową. Automatyczna praca trwa podczas otwartej strony; po przerwaniu można wznowić. Wyglądu nie sprawdzono w rzeczywistej przeglądarce z powodu niedostępnego hosta przeglądarki.

Zmiana widoku 2026-12-12: licznik obejmuje oczekujące na ocenę i poprawę; tabela szczegółów zawiera tylko ćwiczenia wymagające decyzji po próbach. Liczba prób nie jest pokazywana w uwadze. Zobacz [dziennik](../../runs/2026-12-12-widok-decyzji-weryfikacji.md).
