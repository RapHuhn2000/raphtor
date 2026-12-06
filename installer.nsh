; Registriert Mein Browser bei Windows als Browser (erscheint unter Einstellungen -> Standard-Apps)
!macro customInstall
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser" "" "Mein Browser"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\DefaultIcon" "" "$INSTDIR\MeinBrowser.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\shell\open\command" "" '"$INSTDIR\MeinBrowser.exe"'
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities" "ApplicationName" "Mein Browser"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities" "ApplicationDescription" "Mein Browser"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities" "ApplicationIcon" "$INSTDIR\MeinBrowser.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities\URLAssociations" "http" "MeinBrowserURL"
  WriteRegStr SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities\URLAssociations" "https" "MeinBrowserURL"
  WriteRegStr SHELL_CONTEXT "Software\RegisteredApplications" "MeinBrowser" "Software\Clients\StartMenuInternet\MeinBrowser\Capabilities"
  WriteRegStr SHELL_CONTEXT "Software\Classes\MeinBrowserURL" "" "Mein Browser URL"
  WriteRegStr SHELL_CONTEXT "Software\Classes\MeinBrowserURL" "URL Protocol" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\MeinBrowserURL\DefaultIcon" "" "$INSTDIR\MeinBrowser.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\MeinBrowserURL\shell\open\command" "" '"$INSTDIR\MeinBrowser.exe" "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "Software\Clients\StartMenuInternet\MeinBrowser"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "MeinBrowser"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\MeinBrowserURL"
!macroend
