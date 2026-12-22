#!/bin/sh
# 版の印を更新（開いているアプリが新しい版に自動で切り替わる）
sed -i "0,/const BUILD='[0-9]*'/s//const BUILD='$(date -u +%Y%m%d%H%M%S)'/" task-app/index.html
