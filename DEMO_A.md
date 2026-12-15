# Windows-Demo: Route A

Die Demo verwendet die aktuelle Extended-Tour-Fassung und erlaubt genau eine
Route: Palm Cove → Thunder Highway → Painted Desert → Death Valley → Neon City.
Sie endet regulär bei Ziel A, einschließlich der Neon-City-Zielsequenz.

Die Straße verzweigt sich nicht. Die Kurven, Höhen, Tunnel, zusätzliche Kurve
und Gerade pro Stage, Streckenlänge und Zeitboni der vollständigen Route A
bleiben erhalten. Alle drei Schwierigkeitsstufen und alle Radiosender sind
verfügbar. Du startest mit dem Rosso Spider und schaltest bei Ziel A den
Giallo Toro frei. Die Abzeichenübersicht zeigt nur erreichbare Abzeichen.
Die Demo verwendet Classic-Grafik. Karte, Streckenrekorde und automatische
Menüfahrten zeigen ausschließlich die fünf Demo-Stages.

## Bauen und prüfen

```powershell
npm run check
npm run qa:demo
npm run build:demo
```

`build:demo` baut mit `--mode demo-desktop` zuerst die Dateien in
`output/demo-a/dist`. Danach legt das Skript den Spielinhalt mit Manifest in
`output/independent-runtime/desktop-game-<Zeitstempel>` ab. Der letzte
Ausgabeschritt nennt den genauen Pfad. Für eine ausführbare Windows-Version
wird zusätzlich die Desktop-Laufzeit benötigt.

Ein normaler Build bleibt die Vollversion mit 16 Routen. URL-Parameter und
Abzweigbefehle können die Demo nicht auf eine andere Route umstellen.

Die Desktop-Kennung lautet `game-20261009-93986676-demo-a`. Zusätzlich verwenden
alle lokalen Speicherwerte den Präfix `sunset-coast-run.demo-a`. Einstellungen,
Bestzeiten, Highscores und Abzeichen der Vollversion bleiben erhalten.
Die Demo speichert ihre Rekorde lokal und nutzt keine Online-Ranglisten.

## Automatischer Test

`qa:demo` prüft die Routensperre, die Karte, die verfügbaren Belohnungen,
Straßengeometrie, Zeitboni, getrennte Rekorde und die 16 Routen der Vollversion.
Der Bericht `output/demo-a/demo-validation.json` enthält die simulierten
Fahrten auf allen drei Schwierigkeitsstufen.

## Windows-Paket vom 23. Oktober 2026

Das damalige Paket lag unter `output/windows/Velvet-Cruise-Demo-A-Windows-2026-10-23`.
Zum Starten von `Velvet Cruise Demo.exe` wird das gesamte Verzeichnis benötigt.
Die folgenden Testnachweise beziehen sich auf dieses Paket.

- `output/demo-a/native-validation.json`: drei vollständige Fahrten durch die
  Windows-Laufzeit mit echtem Tastatur-Menüinput, einschließlich Versuchen mit
  drei abweichenden Routenparametern. Alle enden bei Ziel A. Karte und
  Zielsequenz wurden zusätzlich als Bilder geprüft.
- `output/windows/windows-demo-a-verification.json`: Spielmanifest, native
  Laufzeitdateien, Paketprüfsummen und Integrität sämtlicher ZIP-Einträge.

Die automatisierten Fahrten ersetzen keinen manuellen Fahrgefühltest und
keinen Test mit einem physischen Gamepad.
