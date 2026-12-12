# Poprawa ćwiczeń „dare voce a”

- Data: 2026-12-12
- Status: zakończono
- Cel: poprawić cztery wskazane ćwiczenia zamiast pozostawiać je wyłączone, z zachowaniem identyfikatorów i historii.
- Powiązana specyfikacja: [Włoskie ściągnięcia cloze](../specs/implemented/2026-12-12-wloskie-sciagniecia-cloze.md).
- W jednej transakcji zmieniono klucze i sąsiadujący tekst czterech ćwiczeń: `a i` na `ai`, `a le` na `alle`. W pierwszym ćwiczeniu poprawiono także polskie tłumaczenie. Przed zapisem wykonano kopię zmienianych rekordów w prywatnym katalogu tymczasowym.
- Sprawdzono cztery złożone zdania, poprawność walidacji oraz zachowanie identyfikatorów i liczby zapisanych odpowiedzi: odpowiednio 7, 2, 2 i 0. Nie usuwano historii ani stanu FSRS.
- Wynik: cztery ćwiczenia mają poprawną aktualną walidację i mogą być wybierane do nauki zgodnie z jej harmonogramem i stanem wykorzystania.
