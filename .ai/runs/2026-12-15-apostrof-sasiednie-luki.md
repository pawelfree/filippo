# Apostrof między sąsiednimi lukami

Data: 2026-12-15
Status: w toku

Cel: poprawić odpowiedź „l'unto” i zapobiec błędnemu wstawianiu spacji w innych ćwiczeniach z elizją.

Odczyt ćwiczeń wykazał, że fragmenty odpowiedzi to `l'` oraz `unto`, bez tekstu pomiędzy nimi. Ekran nauki wymusza jednak spację między sąsiednimi lukami; podobne dane występują dla `dell'` i `all'`. Zapisy ćwiczeń są poprawne; problem jest w wyświetlaniu i ocenie połączonych luk.

Poprawiono łączenie sąsiednich luk w przeglądarce: po fragmencie zakończonym apostrofem nie jest dopisywana spacja; istniejące odstępy jawne i pozostałe sąsiadujące słowa zachowują dotychczasowe zachowanie. Zapis istniejącego ćwiczenia był prawidłowy i nie wymagał modyfikacji bazy. Instrukcja generatora precyzuje zapis elizji i jawnych odstępów.

Test przed poprawką odtworzył błąd; po poprawce 43 testy ekranu przeszły, w tym proste i typograficzne apostrofy, zapis fragmentów oraz przepisywanie po błędzie. Kompilacja przeszła, obraz Dockera przebudowano i kontener uruchomiono ponownie.

Status: zakończono.
