Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"

; محدّث صغير: بيستبدل app.asar بس جوه النسخة المثبتة — من غير أدمن ومن غير ما يلمس بيانات المستخدم
Name "تحديث GAMA SOLUTIONS"
OutFile "GAMA-SOLUTIONS-Update-__VER__.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Shop"
ShowInstDetails nevershow
SilentInstall normal
BrandingText "GAMA SOLUTIONS"

Var INST

Function .onInit
  StrCpy $INST ""

  ; 1) مفتاح إزالة التثبيت في الريجستري (أول مفتاح فيه resources\app.asar)
  StrCpy $0 0
  loop:
    EnumRegKey $1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall" $0
    ${If} $1 == ""
      Goto doneReg
    ${EndIf}
    ReadRegStr $2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$1" "InstallLocation"
    ${If} $2 != ""
    ${AndIf} ${FileExists} "$2\resources\app.asar"
      StrCpy $INST $2
      Goto doneReg
    ${EndIf}
    IntOp $0 $0 + 1
    Goto loop
  doneReg:

  ; 2) fallback: مكان التثبيت الافتراضي
  ${If} $INST == ""
    StrCpy $INST "$LOCALAPPDATA\Programs\Shop"
  ${EndIf}

  ${IfNot} ${FileExists} "$INST\resources\app.asar"
    MessageBox MB_ICONSTOP "مش لاقي نسخة البرنامج على الجهاز. نزّل المُسطّب الكامل من جديد."
    Abort
  ${EndIf}
FunctionEnd

Section "update"
  ; البرنامج لو مفتوح، app.asar بيبقى مقفول — نقفله الأول
  ExecWait '"$SYSDIR\taskkill.exe" /IM "GAMA SOLUTIONS.exe" /F'
  ExecWait '"$SYSDIR\taskkill.exe" /IM Shop.exe /F'
  Sleep 2000

  SetOutPath "$INST\resources"
  File /oname=app.asar "payload\app.asar"

  WriteINIStr "$INST\update.txt" "update" "version" "__VER__"
SectionEnd

Function .onInstSuccess
  ${IfNot} ${Silent}
    MessageBox MB_OK|MB_ICONINFORMATION "تم التحديث. افتح البرنامج عادي — بياناتك زي ما هي."
  ${EndIf}
FunctionEnd
