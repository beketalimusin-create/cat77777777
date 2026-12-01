; Remember the language picked in the installer, so the app opens in it on first run.
; Silent runs (auto-updates) keep the file from the first install.
!macro customInstall
  ${IfNot} ${Silent}
    FileOpen $0 "$INSTDIR\install-lang.txt" w
    FileWrite $0 "$LANGUAGE"
    FileClose $0
  ${EndIf}
!macroend
