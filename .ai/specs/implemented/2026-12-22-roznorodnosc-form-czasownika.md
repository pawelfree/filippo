# Różnorodność form czasownika w ćwiczeniach

Status: implemented  
Utworzono: 2026-12-22

Zaimplementowano: 2026-12-22 — instrukcje i test żądania spełniają kryteria.

## Problem

Zestaw ćwiczeń dla jednego znaczenia może używać tej samej formy czasownika, mimo możliwości naturalnego pokazania innych czasów lub trybów.

## Zamierzone zachowanie i zakres

Przy generowaniu nowego zestawu dla czasownika lub wyrażenia z czasownikiem model powinien starać się różnicować czasy lub tryby samego ćwiczonego czasownika między przykładami, kiedy jest to naturalne i zgodne ze znaczeniem. Preferuje częste formy odpowiednie do poziomu ucznia; trudniejszych używa, gdy pasują do kontekstu. Naturalność, poprawność, jednoznaczność i wierne tłumaczenie mają pierwszeństwo. Powtarzanie form jest dozwolone, gdy alternatywy nie pasują; nie wprowadza się sztywnego odrzucania ani regeneracji istniejących ćwiczeń.

## Kryteria akceptacji

- [x] Instrukcja generowania osobno wskazuje formę ćwiczonego czasownika, a nie tylko gramatykę kontekstu.
- [x] Instrukcja zachowuje powyższe priorytety i dopuszcza powtórzenia oraz wyrażenia nieodmienne.
- [x] Test sprawdza, że instrukcja trafia do żądania generowania; istniejące testy przechodzą.

## Otwarte pytania

Brak.

Powiązany [przebieg](../../runs/2026-12-22-roznorodnosc-form-czasownika.md).
