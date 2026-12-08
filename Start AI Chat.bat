@echo off
cd /d "%~dp0"
where ollama >nul 2>nul || (echo Ollama is not installed. Get it free at https://ollama.com/download & pause & exit /b)
curl -s http://127.0.0.1:11434/api/version >nul 2>nul || start "" /min ollama serve
if not exist node_modules call npm install
if not exist .next\BUILD_ID call npm run build
start "" http://localhost:3000
npm start
