@echo off
setlocal
set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"

if not exist "%BLENDER%" (
  echo Blender 5.3 tidak ditemukan di:
  echo   %BLENDER%
  echo Ubah variabel BLENDER di file ini kalau lokasinya berbeda.
  pause
  exit /b 1
)

tasklist /FI "IMAGENAME eq blender.exe" 2>nul | find /I "blender.exe" >nul
if not errorlevel 1 (
  echo Blender sudah terbuka.
  echo Kalau server MCP belum jalan: sidebar 3D Viewport -^> MCP for Blender -^> Connect to MCP server.
  timeout /t 6 >nul 2>nul
  exit /b 0
)

echo Membuka Blender dan menyalakan server MCP ^(port 9876^)...
start "" "%BLENDER%" --python-expr "import bpy; bpy.ops.preferences.addon_enable(module='blender_mcp'); bpy.ops.blendermcp.start_server()"
exit /b 0
