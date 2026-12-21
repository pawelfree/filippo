# Różnorodność form czasownika

Data: 2026-12-22  
Status: zakończony

Cel: zachęcić generator do różnicowania form ćwiczonego czasownika w zestawie, bez wymuszania nienaturalnych zdań. [Specyfikacja](../specs/implemented/2026-12-22-roznorodnosc-form-czasownika.md).

Działania: przejrzano instrukcje generatora, testy i wcześniejsze reguły. Obecne zasady dotyczą gramatyki całego zdania, ale nie wskazują wyraźnie formy ćwiczonego czasownika.

Działania: doprecyzowano instrukcję dla modelu i sprawdzono jej obecność w wysyłanym żądaniu. Zachowano możliwość powtarzania form i istniejące reguły walidacji.

Kontrole: 10 testów generatora, `npm run build` i `git diff --check` zakończone poprawnie. Nie wysyłano rzeczywistego żądania generowania: zachowanie modelu pozostaje probabilistyczne.

Decyzja i wynik: zasada dotyczy każdego znaczenia osobno i nowych żądań; wcześniejsze ćwiczenia i żądania w toku pozostają bez zmian. Nierozwiązane problemy: brak znanych.
