; Wird von installer.nsh geladen, nachdem common.nsh von electron-builder bekannt ist.
; Die Seite "Zielordner" bekommt das Aussehen ueber den Hinweis, den electron-builder direkt vor ihr setzt
!ifmacrodef skipPageIfUpdated
  !macroundef skipPageIfUpdated
  !macro skipPageIfUpdated
    !define UniqueID ${__LINE__}
    Function skipPageIfUpdated_${UniqueID}
      ${if} ${isUpdated}
        Abort
      ${endif}
    FunctionEnd
    !define MUI_PAGE_CUSTOMFUNCTION_PRE skipPageIfUpdated_${UniqueID}
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW RaphtorDirShow
    !undef UniqueID
  !macroend
!endif
