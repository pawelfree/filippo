# Przepisanie błędnej odpowiedzi cloze

Status: implemented
Created: 2026-12-11
Implemented: 2026-12-11 — wdrożono etap przepisywania i zachowanie pierwotnego wyniku.
Updated: 2026-12-18 — usunięto komunikat o błędnej odpowiedzi, pozostawiając szary wzór i przepisywanie.
Updated: 2026-12-25 — również pełny błędny wpis wymaga ostrzeżenia przed przepisywaniem; zobacz [zmianę](2026-12-25-ostrzezenie-blednej-odpowiedzi.md).

## Problem i zachowanie

Po zatwierdzeniu błędnej odpowiedzi uczeń przepisuje poprawne słowa widoczne na szaro w lukach przed przejściem do oceny. Próba po wskazówce nie zastępuje pierwotnej odpowiedzi; jej ocena FSRS to Again.

## Kryteria akceptacji

- [x] Prawidłowa odpowiedź przechodzi jak dotąd do oceny; niepusta niepełna zachowuje ostrzeżenie i drugi Enter, pusta trafia do przepisywania od razu.
- [x] W każdej luce po błędnej odpowiedzi jest szary wzór; uczeń musi wpisać wszystkie fragmenty poprawnie, zanim przejdzie do oceny.
- [x] Wzór i wpis zaczynają się w tym samym miejscu; kursor znajduje się przed wzorem i przemieszcza za wpisanym tekstem, a pozostały wzór jest jasnoszary. Dodano 11.12.2026.
- [x] Pierwotna odpowiedź i licznik są zachowane do wysłania; wynik po podpowiedzi nie tworzy dodatkowej oceny ani nie zmienia Again.
- [x] Odświeżenie zachowuje etap i wpis; obsługiwane są wiele luk, akcenty, klawiatura i przycisk ekranowy.
- [x] Testy obejmują cały przepływ, zapis pierwotnej odpowiedzi i wznowienie; style używają systemu projektowego.

## Otwarte pytania

Brak.
