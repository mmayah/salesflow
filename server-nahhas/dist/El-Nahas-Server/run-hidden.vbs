Set sh = CreateObject("WScript.Shell")
d = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\"))
sh.CurrentDirectory = d
sh.Run "cmd /c """ & d & "start.cmd""", 0, False
