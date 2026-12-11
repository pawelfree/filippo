# Częściowe wyniki generowania ćwiczeń

Status: implemented
Created: 2026-12-10
Implemented: 2026-12-10 — niezależna walidacja pozycji, podsumowanie i angielska instrukcja.

## Problem i zachowanie

Nadmiarowy wpis lub jeden błędny fragment odpowiedzi OpenAI powoduje utratę całej paczki. Aplikacja zachowuje poprawne ćwiczenia i wyjaśnia częściowe niepowodzenie; dane spoza żądania i niejednoznaczne lub błędne ćwiczenia są odrzucane.

## Zakres i kryteria akceptacji

- [x] Każde żądane znaczenie i pozycja są rozliczane osobno; powtórzenia znaczeń dają się bezpiecznie wykorzystać bez powielania pozycji.
- [x] Puste fragmenty tekstowe są usuwane, a każde ćwiczenie przechodzi pełną dotychczasową walidację, z uwzględnieniem unikalności identyfikatora.
- [x] Brakujące i wadliwe pozycje są raportowane; automatyczne ponowienie dotyczy nadal tylko znaczeń bez ćwiczeń.
- [x] Instrukcja generowania jest po angielsku, zachowuje reguły i wyraźnie wymaga unikalnych znaczeń i niepustych fragmentów. Licznik tokenów nie był dostępny; porównano liczbę znaków.
- [x] Testy obejmują powtórzenia, puste fragmenty, częściową walidację, błędne identyfikatory oraz zachowanie istniejących danych.

## Otwarte pytania

Brak.
