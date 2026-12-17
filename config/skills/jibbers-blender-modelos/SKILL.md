---
name: Jibbers Blender y Unity
description: Modela, revisa y exporta assets 3D para Jibbers usando Blender (MCP oficial de Blender Lab), Unity 6/URP y fun.jibbers.map-tools 0.5.0 en el proyecto valle-nevado. Úsala cuando haya que crear modelos, cajones, rails, edificios, texturas, mapas .jbrmap o automatizar Blender/Unity para Jibbers.
---

# Jibbers · Blender + MCP + Unity

Skill para producir geometría y assets para mapas de Jibbers sin romper la base
editable de Valle Nevado.

## Entorno comprobado

- Proyecto: `~/Proyectos/Personal/jibbers-valle-nevado`.
- Documentación de mapas: `~/Proyectos/Personal/jibbers-valle-nevado/GUIA-MODELOS-JIBBERS.md`.
- Unity: `~/Proyectos/Personal/jibbers-valle-nevado/abrir-unity.sh` (6000.3.12f1, URP 17.3.0).
- SDK oficial: `UnityProject/Packages/fun.jibbers.map-tools` 0.5.0.
- Blender: 5.3.0 Flatpak; wrapper en `~/.local/bin/blender`.
- MCP oficial: Blender Lab `blender-mcp` 1.0.3; addon `bl_ext.blender_lab.mcp`.
- OpenCode MCP: servidor global `blender`, puerto `localhost:9876`.
- Binario MCP: `~/.local/bin/blender-mcp`.
- Extensión Blender: `~/.var/app/org.blender.Blender/config/blender/5.3/extensions/blender_lab/mcp/`.

## Comprobar antes de usarlo

```bash
~/.opencode/bin/opencode2 mcp list
ss -ltnp | grep 9876 || true
~/.local/bin/blender --version
```

- `blender` debe aparecer `connected`.
- El puerto 9876 solo existe cuando Blender está abierto con el addon MCP o se
  arranca el puente en segundo plano. Si no está oyendo, no llames a las tools
  del puente interactivo.
- El addon requiere acceso online de Blender; `use_online_access` ya está
  guardado en las preferencias del usuario. Aun así, en CLI conviene pasar
  `--online-mode`.
- Flatpak tiene `/tmp` privado. **No uses rutas `/tmp/...` para archivos que
  deban cruzar entre OpenCode, Blender y Unity.** Usa rutas bajo `~` o el
  proyecto, por ejemplo `~/Proyectos/Personal/jibbers-valle-nevado/output/`.
- `render_thumbnail_to_path` devuelve una ruta dentro del `/tmp` de Flatpak que
  el host no ve. Para generar previas desde segundo plano, renderiza con
  `execute_blender_code` a una ruta del proyecto (`~/...png`).

### Arrancar Blender

- Interactivo (el addon auto-arranca el puente si está activado):

  ```bash
  ~/.local/bin/blender --online-mode ~/ruta/escena.blend
  ```

- Segundo plano, sin ventana, para automatización:

  ```bash
  ~/.local/bin/blender --background --online-mode \
    ~/ruta/escena.blend --command blender_mcp --port 9876
  ```

  Sin archivo `.blend` también vale; crea una escena vacía al vuelo. El modo
  background es síncrono y no admite respuestas diferidas del addon. Deja un
  solo puente en 9876. Si ya hay un Blender interactivo, no arranques otro.

- Para matar un puente de prueba, localiza el PID con `ss -ltnp | grep 9876`
  y termínalo solo si sabes que es tuyo.

## Herramientas MCP disponibles

Prefiere inspeccionar y luego actuar:

1. `get_objects_summary`, `get_object_detail_summary`, `get_blendfile_summary_*`:
   inspeccionan la escena abierta. No asumas nombres ni valores que no existan.
2. `get_screenshot_of_window_as_image` / `get_screenshot_of_area_as_image`:
   revisan visualmente una ventana interactiva.
3. `execute_blender_code`: ejecuta Python `bpy` en la escena abierta. Es la
   herramienta principal para construir/modificar geometría, materiales y
   renders. Devuelve datos estructurados (dict/list) e imprime poco texto.
4. `*_for_cli`: abren un `.blend` en un Blender background independiente y
   ejecutan/consultan código; requiere `BLENDER_PATH` (ya configurado en
   OpenCode a `~/.local/bin/blender`). Úsalas para auditorías o exportaciones
   por lotes que no deban tocar la escena abierta.
5. `search_api_docs` / `search_manual_docs`: consultan la documentación RST
   empaquetada antes de escribir código `bpy` dudoso.

El MCP ejecuta código Python sin sandbox real. No borres ni sobrescribas
escenas del usuario sin confirmación; guarda una copia o versiona el `.blend`.
Trabaja primero en copias (`backups/` o escena de prueba).

## Flujo de modelado para un asset Jibbers

1. **Definir el contrato**: tipo de objeto, dimensiones en metros, punto de
   origen, eje de deslizamiento (si es rail/cajón), superficie (`Jib`, `Snow`,
   `Generic`), colisión esperada, presupuesto de triángulos y si se repetirá.
2. **Inspeccionar Blender** con las tools MCP antes de modificar. Si trabajas
   con un `.blend` real, crea una copia o usa `*_for_cli` para leerlo.
3. **Modelar** con `execute_blender_code` sobre una colección identificable
   (`Jibbers/<asset>`):
   - Unidades en metros; origen en el centro de la base o en el pivote de
     articulación previsto; escala aplicada (sin escalas negativas).
   - Limpiar normales, geometría duplicada y caras internas innecesarias.
   - Para cajones/rails rectos suele bastar una malla o un `MapObject` nativo;
     para elementos propios (edificios, señales, rocas, módulos) usa
     `CustomMapObject`.
   - Evita mallas con submesh innecesarios y comparte material entre piezas.
4. **Materiales**:
   - Inspecciona el resultado con una captura de viewport o un render pequeño.
   - El destino Unity entiende `Custom/CustomObjectLit` y
     `Custom/CustomObjectUnlit`. Las texturas principales son `_BaseMap`,
     `_MetallicMap`, `_RoughnessMap`, `_NormalMap`, `_EmissionMap`.
   - Hornea texturas procedurales a PNG antes de exportar; no esperes que el
     shader de Blender llegue al juego.
   - En assets repetidos, reutiliza las mismas texturas y materiales.
5. **Exportar desde Blender** a FBX limpio para Unity:
   - Selecciona solo la malla/asset del módulo y exporta a una ruta compartida
     (`Assets/ValleNevado/Models/<asset>.fbx` o un staging bajo `output/`).
   - Aplica escala (`transform_apply`), exporta unidades FBX y evita
     animaciones/rigs si no hacen falta.
   - Blender usa Z arriba y Unity Y arriba; **verifica el eje de recorrido
     después de importar en Unity** (no asumas la conversión). El contrato de
     Jibbers es: Y local arriba, Z local a lo largo del cajón/rail.
   - Si el asset necesita colisión compleja, exporta/crea una malla convexa
     legible (`Read/Write` activado); prefiere cajas, esferas o cápsulas.
6. **Pasar a Unity**:
   - Copia/importa el FBX en `UnityProject/Assets/ValleNevado/Models/`.
   - Activa `Read/Write` en import settings de las mallas exportadas,
     incluidos los colisionadores convexos.
   - Crea un `CustomMapObject` bajo el contenedor de objetos del `Terrain`
     (`MapObjects`) o bajo el `Terrain` que corresponda al chunk.
   - Asigna `Visual` con `MeshFilter` + `MeshRenderer` usando
     `CustomObjectLit`/`Unlit`, no un material de nieve.
   - Añade `Contacto` con `BoxCollider`/`CapsuleCollider`/`SphereCollider`
     (o `MeshCollider` convexo y legible). Separa visual de colisión.
   - `SurfaceType`: `Jib` para rails/cajones, `Snow` para superficies de nieve,
     `Generic` para estructuras. Para rails curvos elige el `intendedUpMethod`
     adecuado (`PerBody...` o `*Projected`) y **comprueba los gizmos y la
     interacción real en Jibbers**.
7. **Validar en Unity antes de exportar**:
   - No uses un material de terreno de nieve en `CustomMapObject`.
   - Estado conocido del proyecto: `ValleNevadoTools.cs` asigna actualmente
     `SnowTerrain.mat` a `customObjectMaterial` y `customObjectUnlitMaterial`
     al importar. En copia de prueba, poner ambas plantillas a `null` hizo que
     el SDK resolviera `Custom/CustomObjectLit` y la textura correctamente.
     Si sigues viendo `Custom/BasicSnowTerrain` en un objeto importado, es este
     fallo, no tu modelo.
   - El validador Python de base (`tools/validate_jbrmap.py`) asume un único
     chunk y que cada `MapObject` es un remonte; no lo uses sin adaptarlo para
     un mapa con objetos propios. Valida con el log de exportación y prueba en
     Jibbers.
8. **Exportar el mapa**:
   - Selecciona `ValleNevado_Map` (el que tiene `MapExporter`).
   - Exporta con **Export** / `Ctrl+Shift+E` o, por lotes, llama a
     `MapExporter.Export(directorio_con_barra_final)`.
   - El archivo resultante es
     `~/.config/Jibbers/Maps/<id>.jbrmap`. El ID debe tener 1–36 caracteres
     ASCII (`A-Z`, `a-z`, `0-9`, `-`, `_`). Mismo ID = sobrescritura.
   - No uses `ImportBaseBatch` para exportar una escena de autoría: reimporta
     la base. Trabaja con una copia de escena y conserva la base intacta.
   - Antes de actualizar en mod.io, sube `Map Version`.

## Optimización para Jibbers/Unity

- Presupuesto bajo de triángulos para props repetidos; usa LODGroup en
  edificios y objetos que se vean a distancia.
- Usa `disableDistanceCulling` solo en hitos grandes que deben verse lejos;
  no lo actives por defecto.
- Reutiliza mallas, materiales y texturas. El exportador de Jibbers deduplica
  por ruta/clave de asset; nombres únicos y estables importan.
- Prefiere colisiones primitivas y separa la malla visible de la física.
- Agrupa visualmente por objeto; no anides `CustomMapObject`.
- El terreno actual de 2200 m tiene ~1,07 m por muestra: sirve para el relieve
  general, no para microdetalle de snowpark. Para módulos y bordes precisos usa
  geometría y colliders propios.
- Si un render o export va a una ruta, verifica que sea accesible tanto para
  Flatpak como para el host (`$HOME/...`).

## Verificación rápida de la integración

Antes de dar por terminada una tarea, comprueba al menos:

```bash
~/.opencode/bin/opencode2 mcp list
```

Y si tocaste el mapa, valida el `.jbrmap` y prueba la bajada en Jibbers.
Documenta qué se probó visualmente y qué solo se comprobó a nivel de datos.
