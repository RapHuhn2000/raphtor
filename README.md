<div align="center">

<img src="docs/logo.png" width="110" alt="Raphtor">

# Raphtor

**Dein eigener Browser. Schnell, dunkel und mit allem, was du brauchst.**

[![Download](https://img.shields.io/badge/Download-Windows-7c5cff?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe)
[![Webseite](https://img.shields.io/badge/Webseite-ansehen-2b2b36?style=for-the-badge)](https://raphuhn2000.github.io/raphtor/)
[![Version](https://img.shields.io/github/v/release/RapHuhn2000/raphtor?style=for-the-badge&color=5b6cff&label=Version)](https://github.com/RapHuhn2000/raphtor/releases/latest)
[![Lizenz](https://img.shields.io/badge/Lizenz-MIT-2b2b36?style=for-the-badge)](LICENSE)

Deutsch · [English](README.en.md)

<img src="docs/startseite.png" alt="Die Startseite von Raphtor" width="860">

</div>

## Warum Raphtor?

Ein Browser, der aussieht wie du ihn willst und nebenbei viel erledigt, wofür du sonst Erweiterungen brauchst. Läuft auf Chromium, fühlt sich vertraut an, ist aber aufgeräumt, dunkel und ohne Werbung.

| | |
|---|---|
| 🌙 **Immer dunkel** | Jede Seite wird abgedunkelt, auch wenn sie selbst kein dunkles Design hat. Eine eigene Startseite mit Uhr, Suche und Kacheln. |
| 🛡️ **Werbung raus** | DNS-Werbeblocker (AdGuard, Control D oder dein eigener Pi-hole), zusätzliche Filterlisten, automatisches Wegklicken von Cookie-Bannern und Werbung auf YouTube. |
| 🔑 **Passwortmanager** | Verschlüsselt (AES-256), mit Autofill und Speichern direkt auf der Seite. |
| ✏️ **PDFs bearbeiten** | PDF öffnen, auf „PDF bearbeiten“ klicken und Text ändern: Schriftart, Größe, Fett, Kursiv, Farbe, neuen Text einfügen. |
| ⚡ **Flott** | Neue Tabs sind sofort da, inaktive Tabs schlafen und sparen Speicher. |
| 🔒 **Mehr Schutz** | Phishing-Warnung, Warnung vor unverschlüsselten Seiten, Tracking-Parameter werden aus Adressen entfernt. |
| 👥 **Profile & privat** | Mehrere Profile nebeneinander und ein privates Fenster, das nichts speichert. |
| 🏠 **Auch im Heimnetz zuhause** | Router, NAS, Proxmox oder Pi-hole mit eigenem Zertifikat lassen sich öffnen, Raphtor fragt einmal nach und merkt es sich. |

<div align="center">
<img src="docs/pdf-editor.png" alt="PDF-Editor mit Menüleiste" width="860">
<br><sub>Der PDF-Editor mit Menüleiste wie bei Word</sub>
<br><br>
<img src="docs/einstellungen.png" alt="Einstellungen" width="860">
<br><sub>Übersichtliche Einstellungen: Werbeblocker, Aussehen, Datenschutz</sub>
</div>

## Noch mehr

- Tabs, Tab-Gruppen, angeheftete Tabs, Lesezeichenleiste, Verlauf und Downloads
- Vorschläge in der Adressleiste aus Lesezeichen, Verlauf und Google
- „Auf der Seite suchen“, Rechtschreibprüfung und Übersetzen
- Desktop-Verknüpfungen zu einzelnen Seiten, mit Name und Symbol der Seite
- HTML-Dateien und PDFs per Doppelklick in Raphtor öffnen
- Lautstärke-Verstärker bis 400 % und Bild-in-Bild für Videos
- Automatische Update-Hinweise, installiert wird nur, wenn du es willst

## 🧩 Add-Ons

Raphtor lässt sich mit Add-Ons erweitern (ab Version 0.3.16). Im Browser: **⋮ → Add-Ons → Installieren**. Geladen wird aus dem Ordner [addons](addons), jede Datei wird mit einer Prüfsumme kontrolliert.

| Add-On | Was es macht |
|---|---|
| **[Raphtor Speed Dial](addons/speeddial)** | Neue Startseite: große Kacheln in Gruppen, eigene Bilder und Farben, Verschieben per Gedrückthalten, Hintergrund einstellbar, Export und Import. |

## Installieren

1. [**Raphtor-Setup.exe herunterladen**](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe) (alle Versionen unter [Releases](https://github.com/RapHuhn2000/raphtor/releases)).
2. Installer starten und den Schritten folgen.
3. Fertig. Updates meldet Raphtor selbst.

> Windows zeigt eventuell „Der Computer wurde durch Windows geschützt“, weil der Installer nicht signiert ist.
> Dann auf **Weitere Informationen → Trotzdem ausführen** klicken.

## Feedback

Fehler gefunden oder eine Idee? [Fehler melden](https://github.com/RapHuhn2000/raphtor/issues/new?template=fehler.yml) · [Idee vorschlagen](https://github.com/RapHuhn2000/raphtor/issues/new?template=idee.yml)

## Auch für Android

Den [Raphtor Handybrowser](https://github.com/RapHuhn2000/raphtor-handybrowser) gibt es für Android, mit Passwort-Abgleich zum PC.

## Selbst bauen

```
npm install
npm start
```

## Lizenz

MIT, Copyright (c) 2026 RapHuhn2000. Jeder darf Raphtor nutzen, ändern und weitergeben,
solange der Hinweis auf den Urheber erhalten bleibt. Siehe [LICENSE](LICENSE).
Enthaltene Software: Electron und Chromium (eigene Lizenzen).
