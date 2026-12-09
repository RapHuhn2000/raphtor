; Registriert Raphtor bei Windows als Browser (erscheint unter Einstellungen -> Standard-Apps)
!ifndef BUILD_UNINSTALLER
  Var raphtorTmp
  Var raphtorTmp2
!endif

; ---- Aussehen des Installers: dunkel und violett wie der Browser (Bilder aus dem Build-Ordner, erzeugt mit tools\make-installer-art.js)
; Die Seitenbilder (installerSidebar.bmp, installerHeader.bmp) nimmt electron-builder selbst aus dem Build-Ordner.
!ifndef BUILD_UNINSTALLER
  !include "MUI2.nsh"
  !include "WinMessages.nsh"
  !define MUI_BGCOLOR "16161C"
  !define MUI_TEXTCOLOR "ECECF4"
  !define MUI_INSTFILESPAGE_COLORS "9A9AA8 16161C"

  ; Platzhalter: die unteren Knoepfe bleiben im Standardstil von Windows (der Installer-Baukasten kennt keinen Dunkelmodus fuer sie)
  Function RaphtorButtons
  FunctionEnd

  Function RaphtorWelcomeShow
    ; Dunkler Knopfbereich unten, Knopf "Installieren" statt "Weiter"
    SetCtlColors $HWNDPARENT "" "16161C"
    Call RaphtorButtons
    GetDlgItem $raphtorTmp $HWNDPARENT 1
    SendMessage $raphtorTmp ${WM_SETTEXT} 0 "STR:Installieren"
  FunctionEnd

  ; Abschlussseite: Text neben dem Haken ("Raphtor jetzt starten") war dunkel auf dunkel
  Function RaphtorFinishShow
    SetCtlColors $HWNDPARENT "" "16161C"
    Call RaphtorButtons
    FindWindow $raphtorTmp "#32770" "" $HWNDPARENT
    GetDlgItem $raphtorTmp2 $raphtorTmp 1203
    System::Call 'uxtheme::SetWindowTheme(i $raphtorTmp2, w " ", w " ")'
    SetCtlColors $raphtorTmp2 "ECECF4" "16161C"
  FunctionEnd

  ; Fuer Seiten mit Standard-Elementen (Installationsart, Zielordner): Hintergrund und alle Elemente dunkel faerben
  Function RaphtorDirShow
    Push $R1
    Push $R2
    SetCtlColors $HWNDPARENT "" "16161C"
    Call RaphtorButtons
    FindWindow $raphtorTmp "#32770" "" $HWNDPARENT
    SetCtlColors $raphtorTmp "" "16161C"
    StrCpy $R1 0
    raphtorDkLoop:
      FindWindow $R1 "" "" $raphtorTmp $R1
      IntCmp $R1 0 raphtorDkDone
      System::Call 'user32::GetDlgCtrlID(i R1)i .R2'
      ; Die Schaltflaeche "Durchsuchen" (1001) bleibt wie sie ist
      IntCmp $R2 1001 raphtorDkLoop raphtorDkPaint raphtorDkPaint
      raphtorDkPaint:
      System::Call 'uxtheme::SetWindowTheme(i R1, w " ", w " ")'
      SetCtlColors $R1 "ECECF4" "16161C"
      Goto raphtorDkLoop
    raphtorDkDone:
    Pop $R2
    Pop $R1
  FunctionEnd


  Function RaphtorInstShow
    SetCtlColors $HWNDPARENT "" "16161C"
    Call RaphtorButtons
    FindWindow $raphtorTmp "#32770" "" $HWNDPARENT
    SetCtlColors $raphtorTmp "" "16161C"
    ; Protokollliste ausblenden, nur der Balken bleibt
    GetDlgItem $raphtorTmp2 $raphtorTmp 1016
    ShowWindow $raphtorTmp2 0
    GetDlgItem $raphtorTmp2 $raphtorTmp 1006
    SetCtlColors $raphtorTmp2 "9A9AA8" "16161C"
    GetDlgItem $raphtorTmp2 $raphtorTmp 1990
    SetCtlColors $raphtorTmp2 "9A9AA8" "16161C"
    ; Fortschrittsbalken in Violett statt Windows-Gruen
    GetDlgItem $raphtorTmp $raphtorTmp 1004
    System::Call 'uxtheme::SetWindowTheme(i $raphtorTmp, w " ", w " ")'
    SendMessage $raphtorTmp 0x409 0 0xFF5C7C
    SendMessage $raphtorTmp 0x2001 0 0x2A2A34
  FunctionEnd

  !macro customWelcomePage
    !define MUI_WELCOMEPAGE_TITLE "Willkommen bei Raphtor"
    !define MUI_WELCOMEPAGE_TEXT "Raphtor ist ein schneller Browser mit Werbeblocker, eigenem Passwortmanager und dunklem Design.$\r$\n$\r$\nIn wenigen Schritten ist alles eingerichtet."
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW RaphtorWelcomeShow
    !insertmacro MUI_PAGE_WELCOME
    ; Ab hier kennt electron-builder seine Hilfsmakros: Hinweis fuer die Zielordner-Seite nachladen
    !include "${BUILD_RESOURCES_DIR}\raphtorPages.nsh"
  !macroend

  ; Abschlussseite wie electron-builder sie baut (Haken "starten"), nur mit dunklen Farben
  !macro customFinishPage
    Function StartApp
      ${if} ${isUpdated}
        StrCpy $1 "--updated"
      ${else}
        StrCpy $1 ""
      ${endif}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd
    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !define MUI_FINISHPAGE_RUN_TEXT "Raphtor jetzt starten"
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW RaphtorFinishShow
    !insertmacro MUI_PAGE_FINISH
  !macroend

  ; Wird nach der Installationsart-Seite ausgewertet, damit die Einstellung bei der Ordner-Seite ankommt
  !macro customInstallMode
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW RaphtorDirShow
  !macroend

  !macro customPageAfterChangeDir
    !ifdef MUI_PAGE_CUSTOMFUNCTION_SHOW
      !undef MUI_PAGE_CUSTOMFUNCTION_SHOW
    !endif
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW RaphtorInstShow
  !macroend
!endif
; Taskleisten-Pin ueber ein Update retten: Windows entfernt einen angehefteten Eintrag, wenn die Exe waehrend
; des Updates kurz fehlt. Darum vor dem Entfernen der alten Version sichern und nach der Installation zurueckstellen.
; Gesteuert ueber die Einstellung "Bei Updates in der Taskleiste angeheftet bleiben" (Registry HKCU\Software\Raphtor\KeepPinned, "0" = aus).
; Gesichert werden die Verknuepfung und die Reihenfolge der Taskleisten-Symbole (Taskband), damit alles an derselben Stelle bleibt.
!macro customInit
  ; Neue Oberflaeche: dasselbe dunkle Fenster wie beim Update-Dialog (WebView2, setupui\setup.ps1).
  ; Diese Kopie startet nur die Oberflaeche und beendet sich (sonst sperrt sie den Installer fuer die zweite Kopie);
  ; die Oberflaeche startet den Installer danach still (/S). Stille Aufrufe und "/classic" gehen den normalen Weg.
  IfSilent raphtorUiSkip
  System::Call 'shlwapi::StrStrIW(w "$CMDLINE", w "/classic") p .r0'
  StrCmp $0 0 0 raphtorUiSkip
  StrCpy $raphtorTmp "$WINDIR\sysnative\WindowsPowerShell\v1.0\powershell.exe"
  IfFileExists $raphtorTmp +2 0
    StrCpy $raphtorTmp "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"
  IfFileExists $raphtorTmp 0 raphtorUiSkip
  IfFileExists "$TEMP\RaphtorSetupUI\*.*" 0 +2
    RMDir /r "$TEMP\RaphtorSetupUI"
  SetOutPath "$TEMP\RaphtorSetupUI"
  File /r "${BUILD_RESOURCES_DIR}\setupui\*.*"
  StrCpy $R9 ""
  System::Call 'shlwapi::StrStrIW(w "$CMDLINE", w "--auto") p .r0'
  StrCmp $0 0 +2 0
    StrCpy $R9 "-Auto"
  StrCpy $R8 '"$raphtorTmp" -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "$TEMP\RaphtorSetupUI\setup.ps1" -Setup "$EXEPATH" -Guid "${APP_GUID}" -Version "${VERSION}" $R9'
  System::Alloc 80
  Pop $R6
  System::Alloc 16
  Pop $R7
  System::Call '*$R6(i 68)'
  ; CREATE_NO_WINDOW (0x08000000): gar keine Konsole, auch nicht im Windows Terminal
  System::Call 'kernel32::CreateProcessW(p 0, w R8, p 0, p 0, i 0, i 0x08000000, p 0, p 0, p R6, p R7)i.r0'
  StrCmp $0 0 0 +2
    Exec '$R8'
  Quit
  raphtorUiSkip:

  ReadRegStr $raphtorTmp HKCU "Software\Raphtor" "KeepPinned"
  StrCmp $raphtorTmp "0" raphtorNoPin
  IfFileExists "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Raphtor.lnk" 0 raphtorNoPin
    CopyFiles /SILENT "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Raphtor.lnk" "$TEMP\raphtor-pin-backup.lnk"
    nsExec::Exec '"$SYSDIR\reg.exe" export "HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Taskband" "$TEMP\raphtor-taskband.reg" /y'
    Pop $raphtorTmp
  raphtorNoPin:
!macroend

!macro customInstall
  ; Pin zurueckstellen, falls Windows ihn waehrend des Updates entfernt hat
  IfFileExists "$TEMP\raphtor-pin-backup.lnk" 0 raphtorPinDone
    IfFileExists "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Raphtor.lnk" raphtorPinKeep 0
      CopyFiles /SILENT "$TEMP\raphtor-pin-backup.lnk" "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Raphtor.lnk"
      IfFileExists "$TEMP\raphtor-taskband.reg" 0 raphtorNoReg
        nsExec::Exec '"$SYSDIR\reg.exe" import "$TEMP\raphtor-taskband.reg"'
        Pop $raphtorTmp
      raphtorNoReg:
      ; Taskleiste neu laden, damit Eintrag und Position wieder erscheinen (Windows startet den Explorer von selbst neu)
      nsExec::Exec '"$SYSDIR\taskkill.exe" /f /im explorer.exe'
      Pop $raphtorTmp
      System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
    raphtorPinKeep:
    Delete "$TEMP\raphtor-pin-backup.lnk"
    Delete "$TEMP\raphtor-taskband.reg"
  raphtorPinDone:
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor" "" "Raphtor"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\DefaultIcon" "" "$INSTDIR\Raphtor.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\shell\open\command" "" '"$INSTDIR\Raphtor.exe"'
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities" "ApplicationName" "Raphtor"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities" "ApplicationDescription" "Raphtor"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities" "ApplicationIcon" "$INSTDIR\Raphtor.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\URLAssociations" "http" "RaphtorURL"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\URLAssociations" "https" "RaphtorURL"
  WriteRegStr SHELL_CONTEXT "Software\RegisteredApplications" "Raphtor" "Software\Clients\StartMenuInternet\Raphtor\Capabilities"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorURL" "" "Raphtor URL"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorURL" "URL Protocol" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorURL\DefaultIcon" "" "$INSTDIR\Raphtor.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorURL\shell\open\command" "" '"$INSTDIR\Raphtor.exe" "%1"'
  ; Dateien: .html/.htm/.xhtml und .pdf, damit Raphtor unter "Oeffnen mit" und in den Standard-Apps erscheint
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorHTML" "" "Raphtor HTML-Dokument"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorHTML\DefaultIcon" "" "$INSTDIR\Raphtor.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorHTML\shell\open\command" "" '"$INSTDIR\Raphtor.exe" "%1"'
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorPDF" "" "Raphtor PDF-Dokument"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorPDF\DefaultIcon" "" "$INSTDIR\Raphtor.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\RaphtorPDF\shell\open\command" "" '"$INSTDIR\Raphtor.exe" "%1"'
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\FileAssociations" ".htm" "RaphtorHTML"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\FileAssociations" ".html" "RaphtorHTML"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\FileAssociations" ".xhtml" "RaphtorHTML"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor\Capabilities\FileAssociations" ".pdf" "RaphtorPDF"
  WriteRegStr SHELL_CONTEXT "Software\Classes\.htm\OpenWithProgids" "RaphtorHTML" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\.html\OpenWithProgids" "RaphtorHTML" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\.xhtml\OpenWithProgids" "RaphtorHTML" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\.pdf\OpenWithProgids" "RaphtorPDF" ""
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "Raphtor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\RaphtorURL"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\RaphtorHTML"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\RaphtorPDF"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.htm\OpenWithProgids" "RaphtorHTML"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.html\OpenWithProgids" "RaphtorHTML"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.xhtml\OpenWithProgids" "RaphtorHTML"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.pdf\OpenWithProgids" "RaphtorPDF"
!macroend
