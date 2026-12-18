# Rozpoznawanie zdjęć w tle

Status: active
Created: 2026-12-17

## Problem
Rozpoznawanie zdjęć i sprawdzanie wyników zależą od otwartej strony, a administracja nie pokazuje ich przebiegu ani błędów.

## Zachowanie i zakres
Po wysłaniu każde zdjęcie staje się zapisanym zadaniem. Serwer jednym wywołaniem rozpoznaje zdjęcie i zwraca włoskie odpowiedniki samodzielnych polskich wejść, sprawdza istniejące hasła i przekazuje brakujące do istniejącej kolejki znaczeń. Zamknięcie strony po zapisie zadania nie zatrzymuje pracy. Administracja pokazuje stan, datę, wynik oraz błąd każdego zdjęcia. Nie dodawać decyzji o nierozpoznanych słowach. Obowiązują zasady [importu](2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

## Kryteria akceptacji
- [x] Jedno wywołanie AI na zdjęcie rozpoznaje także włoskie odpowiedniki polskich pozycji.
- [x] Wysłanie zdjęcia zleca rozpoznanie bez zapisywania zdjęcia w bazie danych.
- [ ] Zadania działają bez otwartej strony i bez stale uruchomionej instancji.
- [ ] Po przerwaniu serwera stan i możliwe dalsze kroki są zachowane bez podwójnego zapisu.
- [x] Administracja pokazuje stan, wynik i błąd każdego zdjęcia.
- [x] Wybór zdjęć można wyczyścić wraz z komunikatami, a nowe zdjęcia wybrać ponownie.
- [x] Identyfikator zadania otwiera okno z rozpoznanymi słowami, zgodnie z historią generowania znaczeń.
- [ ] Testy i kontrola interfejsu potwierdzają zachowanie.

## Pytania otwarte
Rozwiązanie przewidziano w [specyfikacji niezawodnych zadań w tle](2026-12-17-niezawodne-zadania-w-tle.md). Jeśli przetworzenie zdjęcia nie powiedzie się, aplikacja pokazuje błąd bez prośby o ponowne wgranie. Kryteria pozostają otwarte do wdrożenia i weryfikacji.

[Dziennik](../runs/2026-12-17-zdjecia-w-tle.md).


2026-12-17: niewdrożony wariant zapisujący obrazy w bazie wycofano na polecenie użytkownika. [Dziennik](../runs/2026-12-17-bez-zdjec-w-bazie.md).

2026-12-17: przygotowano lokalnie zlecenie background OpenAI i zapis identyfikatora zamiast zdjęcia. Przetwarzanie i odbiór wyniku wymagają działającej instancji aplikacji; przy skalowaniu do zera mogą czekać do kolejnego uruchomienia. Dodatkowych zasobów GCP nie przygotowywano. Przy `store: false` OpenAI przechowuje wynik tymczasowo; utrata wyniku przed odbiorem uniemożliwi wznowienie bez zdjęcia.

2026-12-18: dodano czyszczenie wybranych zdjęć i komunikatów; automatyczny test formularza przeszedł, kontrola wizualna w przeglądarce pozostaje otwarta. [Dziennik](../runs/2026-12-18-zdjecia-i-oceny.md).
