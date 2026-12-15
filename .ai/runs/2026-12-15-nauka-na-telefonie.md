# Nauka na telefonie

Data: 2026-12-15
Status: w toku

Cel: zmniejszyć widok nauki na telefonach i wyłączyć automatyczne wielkie litery w lukach odpowiedzi. Specyfikacja: brak osobnej specyfikacji dla poprawki.

Ustalenia i działania: poprzednie powiększenie zdań obejmowało telefon; pola luk nie wyłączały kapitalizacji ani korekty. Na ekranach poniżej punktu tablet zastosowano rozmiar 19 z systemu GOV.UK dla zdań; dodano atrybuty klawiatury do wszystkich pól luk.

Kontrole: test ekranu najpierw wykazał brak atrybutu, po poprawce 41 testów ekranu przeszło; kompilacja i obie kontrole GOV.UK przeszły. Obraz Dockera przebudowano, kontener uruchomiono ponownie. Nie sprawdzono fizycznej klawiatury telefonu ani rzeczywistego układu w przeglądarce; działanie może zależeć od klawiatury.

Status: zakończono.
