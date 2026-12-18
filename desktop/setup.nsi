Unicode true
RequestExecutionLevel user
!include "MUI2.nsh"
!include "x64.nsh"
Name "FJRoom"
OutFile "target/FJRoom-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\FJRoom"
Icon app.ico
UninstallIcon app.ico
SetCompressor /SOLID lzma
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FJRoom"
!define MUI_FINISHPAGE_RUN "$INSTDIR\FJRoom.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "Windows x64 is required."
    Abort
  ${EndIf}
FunctionEnd

Section "FJRoom"
  SetOutPath "$INSTDIR"
  File "target/portable/FJRoom.exe"
  File "target/portable/WebView2Loader.dll"
  File "target/portable/Notices.txt"
  File "target/portable/Readme.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\FJRoom.lnk" "$INSTDIR\FJRoom.exe"
  CreateShortcut "$DESKTOP\FJRoom.lnk" "$INSTDIR\FJRoom.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "FJRoom"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.2"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\FJRoom.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\FJRoom.lnk"
  Delete "$DESKTOP\FJRoom.lnk"
  Delete "$INSTDIR\FJRoom.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Notices.txt"
  Delete "$INSTDIR\Readme.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
