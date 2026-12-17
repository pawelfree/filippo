# Pełny ciemny motyw

Data: 2026-12-17. Status: implementacja i testy ukończone; kontrola wizualna pozostaje otwarta.

Cel: wdrożyć ciemny motyw aplikacji bez zmian funkcjonalnych i jasnego wyglądu. Specyfikacja: [pełny ciemny motyw](../specs/2026-12-17-pelny-ciemny-motyw.md).

Dodano wspólną paletę semantycznych zmiennych CSS opartą wyłącznie na tokenach GOV.UK, z wartościami jasnymi i ciemnymi. Wszystkie arkusze ekranów korzystają ze wspólnych nazw kolorów. Dodano ciemne style komponentów GOV.UK, wykresów, pól i stanów oraz deklarację obsługi schematów w stronach HTML. JavaScript i działanie aplikacji nie były zmieniane.

Weryfikacja: build przeglądarki i design systemu przeszedł; 75 testów ekranów, dostępności zasobów GOV.UK i nowej palety przeszło. Automatycznie porównano 407 reguł jasnego schematu ze stanem przed zmianą: wartości są zgodne. Test palety sprawdził kontrast tekstu, kontrolek i wykresów oraz definicje wspólnych zmiennych. `git diff --check` bez błędów.

Ograniczenia: wizualna kontrola nie została przeprowadzona. Host przeglądarki był niedostępny, a narzędzie Computer Use nie dostało dostępu do Chrome ani Safari. Nie potwierdzono renderowania ani automatycznego przyciemniania na rzeczywistym iPhonie i Androidzie. Zmiany lokalne nie zostały wdrożone. Specyfikacja pozostaje aktywna do zakończenia kontroli wizualnej.
