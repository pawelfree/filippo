# Wielowyrazowe luki i włoskie akcenty

Data: 2026-12-10
Status: zakończono
Cel: [dostosować przetwarzanie luk i wprowadzanie akcentów](../specs/implemented/2026-12-10-luki-wielowyrazowe-i-akcenty.md).
Ustalenia: znaczenia „bestia da soma” i „avere le mani impedite” mają obecnie po zero zapisanych ćwiczeń; proces tła wybiera znaczenia bez ćwiczeń w kolejnych cyklach. Bieżące dane są wyłącznie odczytywane.
Działania: dodano bezpieczne rozdzielanie słów i przyciski akcentów; przywrócono fokus i zastosowano normalne liczenie pomyłek. Nie przeprowadzano generowania ani ponownego uruchomienia działającego kontenera.
Weryfikacja: kompilacja wraz z systemem projektowym oraz 64 testy widoku, generatora i kolejki przeszły; po końcowym zabezpieczeniu danych testy podziału przeszły ponownie. Interfejs sprawdzono w testach DOM, bez wizualnego sprawdzenia w przeglądarce.
