# Pomyłka przy niepełnej odpowiedzi

Data: 2026-12-10
Status: zakończono lokalnie
Cel: pierwsze zatwierdzenie niepustej niepełnej odpowiedzi liczy się jako pomyłka przy ocenie, bez wielokrotnego naliczania tego samego ostrzeżenia.
Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
Działania: dodano trwały w szkicu znacznik pierwszego ostrzeżenia i powiązano je z licznikiem pomyłek; poprawiono specyfikację.
Kontrole: kompilacja przeglądarki; 29/29 testów ekranu, w tym Good po uzupełnieniu, zapis oceny i licznika, Hard przy dodatkowej pomyłce, wielokrotne ostrzeżenia oraz pusty wpis. Bez uruchamiania portu 3000.
Wynik: niepełna odpowiedź obniża propozycję oceny, a jej dopisywanie nie nalicza tej samej pomyłki ponownie.
