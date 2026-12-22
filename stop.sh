#!/usr/bin/env bash
# Arrête le serveur local lancé par ./start.sh (utile s'il tourne dans un autre terminal)
if pkill -f "tools/devserver.py"; then echo "Serveur arrêté."; else echo "Aucun serveur en cours."; fi
