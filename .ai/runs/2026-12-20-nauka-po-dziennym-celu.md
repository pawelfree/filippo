# Nauka po dziennym celu

Data: 2026-12-20  
Status: zakończony

Cel: umożliwić naukę nowych znaczeń po ukończeniu dziennej paczki.

Specyfikacja: [nauka po dziennym celu](../specs/implemented/2026-12-20-nauka-po-dziennym-celu.md).

Ustalenie: selekcja i licznik nowych znaczeń ograniczały się do pozostałych pozycji paczki.

Działania: kolejka daje pierwszeństwo pozostałym znaczeniom paczki, następnie pozostałym dostępnym znaczeniom. Licznik dostępnych nowych znaczeń obejmuje całą zweryfikowaną pulę. Paczka i serie nie są rozszerzane o dodatkową naukę.

Sprawdzenia: `npm run build` oraz 73 testy kolejki, weryfikacji, planu i ekranów przeszły na izolowanej bazie testowej Neon. Sprawdzono też `git diff --check`.

Nierozwiązane problemy: brak. Wynik: poprawka dostępna lokalnie.
