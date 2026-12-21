# Mobilne pole cloze

- Data: 2026-12-21
- Status: zakończony
- Cel: ograniczyć szerokość pola odpowiedzi do kontenera podczas wpisywania i przepisywania.
- Diagnoza: lokalny Chrome headless odtworzył przepełnienie: kontener 212 px, pole 617 px. Otoczka inline-block rozszerzała się wraz z polem, którego długość ustalana jest na podstawie podpowiedzi.
- Zmiana: ograniczono szerokość otoczki z uwzględnieniem marginesów; zsynchronizowano przewijanie nakładki tekstu z polem i zapobiegnięto kurczeniu się znaków.
- Weryfikacja: Chrome headless przy kontenerze 212 px — pole i otoczka 192 px; test rzeczywistego ekranu z długą odpowiedzią — pole w kontenerze, przewijanie pola i nakładki po 484 px. `npm run build:browser` — poprawnie; 45 testów ekranu cloze i dwa testy design systemu — poprawnie.
- Ograniczenia: nie sprawdzono na fizycznym iPhonie ani nie wdrożono aplikacji. Sugestie autouzupełniania iOS nie były zakresem tej poprawki.
- Wynik: naprawiono przepełnienie w kodzie i zweryfikowano w Chrome headless.
