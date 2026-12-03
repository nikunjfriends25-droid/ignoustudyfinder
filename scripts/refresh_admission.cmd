@echo off
rem Weekly refresh of data/admission.json from this computer, because IGNOU's admission portal refuses GitHub's servers.
rem Run by the Windows scheduled task "IGNOU Study Finder admission refresh". Works in its own copy of the repo, so it never
rem touches files being edited. Pushing the new data makes GitHub rebuild the site. Log: refresh.log next to that copy.
title IGNOU Study Finder: refreshing admission data (closes by itself)
set "D=%LOCALAPPDATA%\ignoustudyfinder-refresh"
if not exist "%D%" mkdir "%D%"
echo Refreshing IGNOU admission data. This takes a few minutes and closes by itself.
call :run > "%D%\refresh.log" 2>&1
exit /b %errorlevel%

:run
echo started %date% %time%
if not exist "%D%\repo\.git" git clone -q --depth 1 https://github.com/nikunjfriends25-droid/ignoustudyfinder.git "%D%\repo" || exit /b 1
cd /d "%D%\repo" || exit /b 1
git fetch -q --depth 1 origin main || exit /b 1
git reset -q --hard FETCH_HEAD || exit /b 1
node scripts\collect_admission.mjs || exit /b 1
git add data/admission.json
git diff --cached --quiet && exit /b 0
git -c user.name="admission-refresh" -c user.email="285217803+nikunjfriends25-droid@users.noreply.github.com" commit -q -m "Admission data refresh" || exit /b 1
git push -q origin HEAD:main || exit /b 1
echo pushed %date% %time%
exit /b 0
