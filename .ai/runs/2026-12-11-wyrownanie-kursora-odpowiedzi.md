# Wyrównanie kursora podczas przepisywania

Data: 2026-12-11
Status: zakończono
Cel: wyrównać kursor z początkiem kolejnej litery wzoru.
Specyfikacja: [przepisanie odpowiedzi](../specs/implemented/2026-12-11-przepisanie-blednej-odpowiedzi.md).
Ustalenie: styl ogólny pola ma większy odstęp wewnętrzny niż stały odstęp nakładki; tekst widoczny i rzeczywisty kursor mają różne punkty początku.
Działania: nakładka odczytuje faktyczne odstępy i obramowanie pola; wyrównano również kształtowanie tekstu w polu i nakładce, aby uniknąć różnic w odstępach między literami.
Weryfikacja: najpierw test wykrył rozbieżność odstępów, po poprawce przeszedł; kompilacja systemu projektowego i 35 testów ekranu przeszły. W izolowanym podglądzie Safari sprawdzono kursor przed wzorem i po pierwszej literze. Kontenera użytkownika nie przebudowano.
