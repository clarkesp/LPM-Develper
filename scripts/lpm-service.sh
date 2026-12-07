#!/usr/bin/env bash
# Run LPM in the background as a systemd *user* service (Linux).
# It starts on login, restarts if it crashes, and rebuilds on every (re)start
# so `bun run service restart` picks up code changes.
#
#   bun run service install    # install + start + enable on login
#   bun run service status
#   bun run service logs       # follow logs
#   bun run service restart    # rebuild and restart after changes
#   bun run service uninstall
set -euo pipefail

NAME=lpm
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
UNIT="$UNIT_DIR/$NAME.service"

need() { command -v "$1" >/dev/null || { echo "✗ '$1' not found on PATH" >&2; exit 1; }; }

case "${1:-}" in
  install)
    need bun; need node; need systemctl
    # systemd doesn't load your shell profile, so remember where bun and node live.
    SERVICE_PATH="$(dirname "$(command -v bun)"):$(dirname "$(command -v node)"):/usr/local/bin:/usr/bin:/bin"
    mkdir -p "$UNIT_DIR"
    cat >"$UNIT" <<EOF
[Unit]
Description=LPM – Local Project Manager
After=network.target

[Service]
Type=simple
WorkingDirectory=$REPO
Environment=PATH=$SERVICE_PATH
Environment=NODE_ENV=production
ExecStartPre=$(command -v bun) run build
ExecStart=$(command -v bun) run start
Restart=on-failure
RestartSec=5
TimeoutStartSec=600

[Install]
WantedBy=default.target
EOF
    systemctl --user daemon-reload
    systemctl --user enable --now "$NAME"
    echo "✓ Installed $UNIT"
    echo "  Building and starting… follow with: bun run service logs"
    echo "  Then open http://localhost:5173"
    ;;
  uninstall)
    systemctl --user disable --now "$NAME" 2>/dev/null || true
    rm -f "$UNIT"
    systemctl --user daemon-reload
    echo "✓ Removed $NAME service"
    ;;
  status)  systemctl --user status "$NAME" --no-pager ;;
  logs)    journalctl --user -u "$NAME" -f ;;
  restart) systemctl --user restart "$NAME" && echo "✓ Restarting (rebuilds first): bun run service logs" ;;
  stop)    systemctl --user stop "$NAME" ;;
  start)   systemctl --user start "$NAME" ;;
  *) echo "usage: bun run service {install|uninstall|status|logs|restart|start|stop}"; exit 1 ;;
esac
