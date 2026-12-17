# OpenCode config

Configuración personal de OpenCode para CachyOS + Hyprland, con instalación reproducible.

## Instalación

Requisitos: OpenCode y Node.js/npm. Para el MCP de Blender, sus binarios en `~/.local/bin`; para el panel de cuota, una cuenta de ChatGPT.

```bash
git clone git@github.com:MateoTaito/opencode-config.git
cd opencode-config
./install.sh
```

El script:

- Copia la configuración a `~/.config/opencode` y genera `opencode.json` con tu `$HOME`.
- Instala `@openai/codex` en `~/.local/share/opencode-quota` y enlaza `~/.local/bin/codex`.
- Respalda en `~/.config/opencode.backup-FECHA` los archivos existentes que reemplaza.
- No toca credenciales, inicios de sesión ni `service.json`.

Después, si el panel de cuota lo pide:

```bash
codex login
```

Recarga OpenCode con `/reload` o reinícialo.

## Contenido

- `config/AGENTS.md`, `config/opencode.json.in`, `config/cli.json`: configuración global, MCPs y plugins de terminal.
- `config/agents/openassistant.md`: agente personal OpenAssistant.
- `config/plugins/model-cost-label.ts`: muestra el coste de cada modelo.
- `config/quota/`: panel lateral con la cuota restante de OpenAI Codex y OpenCode Go.
- `config/skills/`: skills personales.
- `deps/codex/`: versiones fijadas para instalar el cliente oficial de Codex.

## Secretos

Este repositorio no incluye `service.json`, tokens, credenciales ni `~/.codex`. Las sesiones OAuth de Cloudflare, OpenCode y Codex se configuran en cada equipo.
