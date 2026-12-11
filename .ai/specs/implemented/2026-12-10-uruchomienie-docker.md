# Uruchomienie Filippo w Dockerze

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — konfiguracja zbudowana i sprawdzona na kopii bazy.

## Problem i zachowanie

Użytkownik chce uruchamiać aplikację za pomocą Dockera, korzystając z dotychczasowych danych i konfiguracji generowania.

## Zakres i kryteria akceptacji

- [x] Docker Compose buduje i uruchamia aplikację lokalnie, wraz z plikami potrzebnymi do nauki i generowania.
- [x] Istniejąca baza SQLite pozostaje na komputerze i przetrwa zatrzymanie i przebudowanie kontenera; migracje można zastosować przy starcie.
- [x] Konfiguracja OpenAI pochodzi z lokalnego `.env`, który nie trafia do obrazu.
- [x] Dokumentacja obejmuje start, zatrzymanie, aktualizację i wskazówki dotyczące danych.
- [x] Konfiguracja i uruchomienie zostaną sprawdzone z odizolowaną kopią bazy, bez użycia OpenAI i bez wpływu na bieżącą instancję.

## Otwarte pytania

Brak.
