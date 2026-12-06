; Registriert Raphtor bei Windows als Browser (erscheint unter Einstellungen -> Standard-Apps)
!macro customInstall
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
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "Software\Clients\StartMenuInternet\Raphtor"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "Raphtor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\RaphtorURL"
!macroend
