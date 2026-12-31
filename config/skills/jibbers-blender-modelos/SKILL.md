---
name: Jibbers Blender y Unity
description: Crea, revisa y exporta modelos y mapas de Jibbers, en especial Valle Nevado. Úsala para Blender Lab MCP, FBX a Unity 6/URP, cajones, rails, edificios, texturas, terreno, colisiones, Map Tools y validación de .jbrmap de Jibbers.
---

# Jibbers · Blender + MCP + Unity

## Elegir el flujo

Proyecto local: `~/Proyectos/Personal/jibbers-valle-nevado`. Lee allí
`GUIA-MODELOS-JIBBERS.md` y, para datos, nieve o remontes, `README.md`.
Referencia comprobada: Unity 6000.3.12f1, URP 17.3.0, `UnityProject/Packages/fun.jibbers.map-tools`
0.5.0 ([SDK 9b8d9f0](https://github.com/jibbers-ski/Map-Tools/tree/9b8d9f037fe1f1117e881ba6254a63c716e01df2)).
Si cambian las versiones, contrasta con `Scripts/MapData/` y `Materials/` del paquete instalado.

- **Catálogo:** usa el prefab `MapObject` con su ID y parámetros dentro del
  `mapObjectContainer` del sector. Editar la malla del placeholder no envía
  esa malla al juego. Respeta `forceUniformScale`.
- **Pieza propia:** define medidas en metros, pivote, recorrido, superficie,
  contactos y número de instancias. Para módulos paramétricos sirve C# de Editor;
  para modelado, UV y texturas usa Blender. **Antes de generar o importar FBX lee
  `references/fbx-unity.md`** (ruta relativa a esta skill).
- **Relieve:** `Terrain` y herramientas del SDK. Prado tiene 2200 / 2048 ≈ 1,07 m
  entre muestras. Usa malla y colisión propias para bordes estrechos. Comprueba
  altura física y capa de nieve; repintar la máscara no esculpe el terreno.
- Conserva los `.blend` fuera de `Assets` y guarda prefabs, escenas, texturas y
  `.meta`. El `.jbrmap` lleva datos como mallas y propiedades de materiales;
  no conserva scripts de Editor, animaciones de esqueletos ni código de shaders.

## Proteger el trabajo

1. Abre `./abrir-unity.sh` desde el proyecto. Para partir de
   `UnityProject/Assets/Scenes/valle-nevado-prado_base.unity`, usa **Save As**
   y cambia **Id** (`idOverride`) y nombre en `ValleNevado_Map → MapExporter`.
   Elige un ID libre, p. ej. `vn-prado-lab`; compruébalo en destino. Mismo ID =
   sobrescritura. Si lo dejas vacío, se deriva del nombre o se genera.
2. **Save As comparte assets.** Antes de esculpir o pintar duplica en Unity
   `TerrainData`, material y ambas máscaras. Reasigna los datos a `Terrain` y
   `TerrainCollider`, el material al terreno y las máscaras a `_SnowMask` /
   `_SnowMask2` y `chunk.snowMask` / `snowMask2`. Para solo colocar objetos
   puedes usar el terreno en lectura. Evita aplicar cambios a prefabs compartidos.
3. Para una prueba aislada, copia `Assets`, `Packages` y `ProjectSettings` a un
   directorio nuevo bajo `$HOME`. Usa `~/.local/bin/unity-editor -projectPath "$COPIA"`
   con ruta absoluta; `abrir-unity.sh` fija el proyecto original. Para un método
   estático de Editor añade `-batchmode -nographics -quit -executeMethod Clase.Metodo`
   y `-logFile "$COPIA/revision.log"`. No abras dos editores sobre el mismo proyecto.
   `ImportBaseBatch` reconstruye
   la base; `regenerar-base.sh` la vuelve a instalar. Ninguno exporta tu escena de trabajo.

## Blender Lab MCP

Blender 5.3.0 Flatpak (`BLENDER_PATH=/home/mts/.local/bin/blender`),
`~/.local/bin/blender-mcp` 1.0.3 y extensión `bl_ext.blender_lab.mcp`.
Busca las firmas actuales en el espacio `blender`.
`~/.opencode/bin/opencode2 mcp list` confirma el servidor de OpenCode;
**`connected` no confirma que haya una escena accesible**.

- **Archivo guardado:** usa `get_blendfile_summary_path_info_for_cli` y
  `get_blendfile_summary_datablocks_for_cli` con `blend_file` absoluto existente.
  Funcionan sin puente en 9876. Cada llamada abre otro proceso (límite de 120 s);
  los cambios no persisten sin guardar o exportar. Si el mismo archivo está
  abierto con cambios, el MCP puede usar una copia temporal `_mcp_NNNN.blend`
  junto al original. Comprueba el archivo cargado y usa salidas explícitas.
- **Escena viva:** comprueba `ss -ltnp 'sport = :9876'`. Si falta el puente,
  abre `~/.local/bin/blender --online-mode` con el addon y autoarranque activos,
  o inicia **un** puente persistente sin ventana en segundo plano:
  ```bash
  ~/.local/bin/blender --background --online-mode --command blender_mcp --port 9876
  ```
  Para cargar un `.blend`, verifica que existe e inserta su ruta antes de
  `--command`. Sin archivo se abre la escena de inicio, que puede incluir un cubo.
  Confirma archivo, colecciones y selección con `get_blendfile_summary_path_info`,
  `get_objects_summary` y `get_object_detail_summary`. Detén solo el puente propio.
- Prefiere las herramientas específicas. Si no cubren la geometría, exportación
  o render, usa `execute_blender_code` o `execute_blender_code_for_cli`. Consulta
  `search_api_docs` / `search_manual_docs` si hace falta. Asigna un **dict** a
  `result`, p. ej. `result = {"archivo": bpy.data.filepath}`. Una expresión
  suelta o `print` no lo sustituye. Background no admite respuestas diferidas.
- Trabaja en copias o colecciones nuevas. No borres objetos ni sobrescribas
  escenas sin confirmación. Flatpak tiene `/tmp` privado: pasa rutas absolutas
  bajo `$HOME` ya expandidas. Las dos herramientas `render_*_to_path` usan el
  temporal de Blender. Para previas usa captura en la interfaz o, en una copia
  con cámara, `scene.render.filepath` absoluto y `bpy.ops.render.render(write_still=True)`.
  Comprueba el archivo desde el host y revisa la imagen.

## Integrar en Unity

- Usa un sector con `export` marcado y `Terrain` activo. Pon cada
  `CustomMapObject` activo bajo el terreno o su `mapObjectContainer` (en Prado,
  `MapObjects`). No anides raíces propias: cada raíz recorre sus descendientes.
  `MapSpawnPoint` debe estar activo bajo el exportador.
- Separa `Visual` (`MeshFilter` + `MeshRenderer`, material por submalla) de
  `Contacto`. Activa **Read/Write** en cada malla. Prefiere `BoxCollider`,
  `SphereCollider` o `CapsuleCollider`; `MeshCollider` exige `sharedMesh`
  legible y `convex`. No dejes `MeshFilter` en proxies de colisión: también
  se extraen como partes. Un objeto solo de colliders se omite; necesita al
  menos una parte válida o una luz `Point`/`Spot`.
- No dependas de `enabled=false`, `isTrigger` o materiales físicos para excluir
  contactos: el SDK recoge componentes en objetos activos y no guarda esos
  estados. `timedVisibility` oculta la parte visual pero mantiene la colisión.
  Evita escalas negativas, nulas y jerarquías con escala no uniforme y rotación.
- `surfaceType`: `Jib` en la raíz de un módulo deslizable, `Snow` para nieve,
  `Generic` para estructuras. El tag exacto `Generic`, `Snow` o `Jib` del
  GameObject de cada collider sobrescribe la superficie heredada. Verifica antes
  si existe en `TagManager` (Prado no los trae). Separa los soportes del contacto
  Jib. `MapImporter` 0.5 no restaura esos tags: revisa superficies al reexportar.
- Recto: `LocalBody`, Y local de la **raíz** arriba, Z a lo largo. Curva en
  planta: cajas orientadas por tramo y `PerBodyYUpZForward`. Arco vertical:
  `LocalBodyRightProjected` con X transversal. Con cápsulas revisa `direction` y
  `JibIntentions.BodyOf`. Comprueba gizmos verde (arriba) y azul (recorrido).
  Conserva `canStabilize`, `canRotate` y `canMagnetize` activos salvo diseño específico.
- Usa `Custom/CustomObjectLit` o `Custom/CustomObjectUnlit`; hornea procedurales.
  Reutiliza `sharedMesh`, materiales y texturas. Las claves del SDK se basan en
  ruta sin extensión y nombre de subasset, o nombre en memoria. Evita colisiones
  de nombres. Usa `LODGroup` para objetos complejos; reserva `disableDistanceCulling`
  para hitos lejanos.

## Exportar y verificar según el alcance

1. **Modelo:** revisa silueta, UV, normales, pivote, dimensiones locales, ejes y
   coincidencia visual/contacto. En Unity guarda y reabre la copia de autoría.
2. **Mapa:** usa ID de 1–36 caracteres `[A-Za-z0-9_-]`. Para pruebas llama a
   `exporter.Export(directorioAbsoluto + "/")` sobre la instancia de la escena
   de trabajo y un destino nuevo. **Export** / `Ctrl+Shift+E` en el Inspector
   escribe por defecto en `~/.config/Jibbers/Maps/<id>.jbrmap`. Para actualizar
   el mismo mapa en mod.io conserva el ID y sube `Map Version`, no el formato.
3. Activa `enableLogs` y `enableBreakdown`. Exige archivo recién escrito, ID y
   recuentos correctos. El SDK puede abortar por escala o escribir **sin**
   una parte o colisión inválida. Lee errores y omisiones aunque exista `Saved to:`.
4. Ejecuta el auditor incluido con las cantidades **esperadas**. Ejemplo para
   dos cajones idénticos texturizados en la base, sin más objetos propios.
   Define `MAPA` con la ruta del archivo exportado:
   ```bash
   python3 ~/.config/opencode/skills/jibbers-blender-modelos/scripts/auditar_jbrmap.py \
     "$MAPA" --custom 2 --parts 2 --colliders 2 --jib 2 --meshes 1 --textures 1 --detalle
   ```
   `--jib` cuenta colliders Jib propios;
   las bibliotecas son globales. Sin expectativas muestra el inventario y comprueba
   estructura, referencias, geometría básica y tamaños locales, pero no detecta
   todo lo omitido. `tools/validate_jbrmap.py` del proyecto complementa esto **solo
   para Prado**: presupone un sector, trata cada `MapObject` como remonte y
   exige una salida por remonte.
5. Para validar la reimportación usa una escena vacía y `MapImporter.SpawnMap`
   como en `references/fbx-unity.md`. Si procede, prueba en Jibbers entrada,
   contacto, uniones, salida y aterrizaje en ambos sentidos a varias velocidades.
   Entrega rutas y resultados; distingue datos comprobados, revisión visual y
   prueba en juego. No atribuyas física o rendimiento a una prueba en batch.
