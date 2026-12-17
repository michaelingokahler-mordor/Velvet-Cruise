# Browser-Demo: Küstenroute bis Ending E

Die Demo enthält die fünf Küstenetappen bis Twilight Bay (Ending E).
Die Demo zeigt die gemalte Original-Streckenkarte mit allen 15 Etappen und den Zielen A bis E.
Auf der Karte lassen sich die fünf Küstenetappen auswählen. Nach dem Rennen zeichnet die Demo die gefahrene Strecke auf derselben Karte rot ein.
Abzweigungen sind gesperrt. Die Streckenrekorde umfassen die fünf Küstenetappen.
Alle drei Schwierigkeitsstufen bleiben verfügbar.
Du startest mit dem Rosso Spider und schaltest bei Ziel E den Azure Coast frei.
Die Abzeichenübersicht zeigt nur Abzeichen, die auf der Küstenroute erreichbar sind.

Straßengeometrie, Streckenlänge und Zeitboni entsprechen der Küstenroute der Vollversion.
Die Demo verwendet Classic-Grafik. Plus-Grafik und gemeinsame Online-Ranglisten bleiben gesperrt.
Lokale Rekorde sind verfügbar.

Vor jedem neuen Aufruf erscheint der Hinweis zur Einstufung ab 6 Jahren.
Der Button `Play the Demo` startet das Spiel nach Bestätigung.
Maus, Touch, Enter, Leertaste und die übliche Gamepad-Bestätigung sind verfügbar.
Bei weiteren Rennen in derselben Sitzung erscheint der Hinweis nicht erneut.

## Bauen und prüfen

```powershell
npm run check
npm test
npm run qa:demo
npm run build:demo
```

`build:demo` erzeugt die Browser-Dateien unter `output/web-demo-e/game`.
Dieser Ordner enthält die `index.html` und alle benötigten Assets.
Der Build erzeugt keine Windows- oder Mac-Demo.
Ein normaler Full-Build behält alle 16 Routen.

Vite setzt die Edition `demo-e` beim Übersetzen.
Routenparameter, Kartenbefehle und Endsequenz-Vorschauen können die Demo nicht auf eine andere Route umstellen.

## Gespeicherte Daten

Die Demo verwendet den Präfix `sunset-coast-run.demo-e`.
Ihre Rekorde und Einstellungen bleiben von der Vollversion und der früheren Route-A-Demo getrennt.
Bestehende Daten beider Fassungen bleiben erhalten.

## Testnachweise

`output/web-demo-e/tests/demo-validation.json` enthält die Ergebnisse der Routenprüfung und der Simulationsfahrten auf allen drei Schwierigkeitsstufen.
Die Prüfung deckt auch Geometrie, Zeitboni, Kartenbegrenzung und unveränderte Full-Routen ab.

`output/playwright/demo-e` enthält die Browser-Prüfung und Bildschirmfotos.
Diese Prüfung verwendet lokale Daten und sendet keine produktiven Highscores oder Statistiken.

Bei laufender Vorschau auf Port 4214 startet dieser Befehl die Browser-Prüfung:

```powershell
npx --yes --package @playwright/cli playwright-cli -s=velvet-demo-e open http://127.0.0.1:4214/ --browser chrome
npx --yes --package @playwright/cli playwright-cli -s=velvet-demo-e run-code --filename tools/qa/demo-e-browser.js
```

Der Build allein ersetzt die veröffentlichte Web-Vollversion nicht.
Manuelle Fahrgefühl- und Gamepad-Tests stehen noch aus.
