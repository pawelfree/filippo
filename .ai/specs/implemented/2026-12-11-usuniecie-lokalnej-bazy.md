# Usunięcie lokalnego przechowywania danych

- Status: implemented
- Utworzono: 2026-12-11

## Problem
Po migracji do Neon aplikacja nadal zawiera konfigurację lokalnej bazy SQLite oraz jej kopię danych.

## Oczekiwane działanie
Filippo korzysta wyłącznie z PostgreSQL, a lokalna baza użytkownika i konfiguracja jej uruchamiania zostają usunięte. Dane w Neon pozostają nienaruszone.

## Zakres
Schemat i klient Prisma, uruchamianie, Docker, dokumentacja, testy oraz pozostałe lokalne pliki danych utworzone na potrzeby migracji.

## Kryteria akceptacji
- [x] Aplikacja i Docker wymagają PostgreSQL i nie używają lokalnego pliku bazy.
- [x] Lokalna kopia danych i pliki migracji związane z jej użytkowaniem są usunięte.
- [x] Odpowiednie testy oraz build przechodzą; dane Neon pozostają dostępne.

## Otwarte pytania
SQLite pozostało wyłącznie w tymczasowych testach historycznych; nie jest dostępne w trybie produkcyjnym.

[Dziennik](../../runs/2026-12-11-usuniecie-lokalnej-bazy.md).

Zakończono: 2026-12-11. Przebudowany kontener działa z Neon; testy i build zakończono pomyślnie.
