# Usunięcie napisu o ocenie cloze

Data: 2026-12-12  
Status: zakończono

Cel: całkowicie usunąć napis „Proponowana ocena” i kod nim sterujący, zachowując obliczanie i wybór oceny. Powiązana [specyfikacja](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Wynik: usunięto element HTML, jego styl oraz kod ustawiający i ukrywający tekst. Ocena nadal jest wyliczana, wyróżniana na przycisku i zatwierdzana przez Enter.

Kontrole: kompilacja, 39 testów ekranu i GOV.UK; po sprawdzeniu braku aktywnych generacji przebudowano kontener. Żądania HTTP potwierdziły brak usuniętego elementu i tekstu. Widok sprawdzono w JSDOM; host rzeczywistej przeglądarki był wcześniej niedostępny w tej sesji.
