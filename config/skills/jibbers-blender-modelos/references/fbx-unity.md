# FBX estático → Unity → Jibbers

Receta medida en Blender 5.3.0, Unity 6000.3.12f1 y Map Tools 0.5.0 para
**una malla estática sin padre**. Para conjuntos con jerarquía comprueba las
transformaciones de cada pieza; no apliques este horneado a rigs.

## 1. Preparar y exportar

Trabaja en una copia, en metros (`METRIC`, `scale_length=1`). Separa la fuente
editable de la malla de exportación. Para un cajón recto de 4 m:

| | Blender XYZ | Unity XYZ |
|---|---|---|
| Tamaño local | `(0.60, 4.00, 0.50)` | `(0.60, 0.50, 4.00)` |
| Centro de la geometría | `(0, 0, 0.25)` | `(0, 0.25, 0)` |
| Pivote central de la base | `(0, 0, 0)` | `(0, 0, 0)` |
| Arriba / avance elegido | `+Z / -Y` | `+Y / +Z` |

En Blender sitúa la geometría entre Z=0 y Z=0,50, con el origen en la base.
Si creas un cubo centrado en el origen, desplaza **los vértices** 0,25 m hacia
arriba después de darle el tamaño y aplicar la escala. No vuelvas a elevar el
objeto. Verifica normales exteriores, UV0, costuras y caras internas. Para piezas
asimétricas marca un extremo o una esquina en la UV para detectar giros.

En modo `OBJECT`, selecciona solo la copia de exportación, hazla activa y
comprueba que no comparte `data` antes de aplicar rotación y escala con
`bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)`.
Actualiza `bpy.context.view_layer.update()` antes de medir. Para exportar esa
selección con `execute_blender_code` (o en la misma llamada `_for_cli` que la preparó):

```python
import bpy, tempfile
from pathlib import Path

ctx = bpy.context
obj = ctx.active_object
assert ctx.mode == "OBJECT" and obj and ctx.selected_objects == [obj]
assert obj.type == "MESH" and obj.parent is None
assert ctx.scene.unit_settings.scale_length == 1
assert obj.location.length < 1e-5 and obj.matrix_world.to_quaternion().angle < 1e-5
assert all(abs(s - 1) < 1e-5 for s in obj.scale)
out = Path(tempfile.mkdtemp(prefix="vn-fbx-", dir=Path.home() / ".cache")) / "VN_Box_04.fbx"
status = bpy.ops.export_scene.fbx(
    filepath=str(out), use_selection=True, object_types={"MESH"},
    global_scale=1.0, apply_unit_scale=True, apply_scale_options="FBX_SCALE_UNITS",
    axis_forward="-Z", axis_up="Y", use_space_transform=True,
    bake_space_transform=True, use_mesh_modifiers=True, use_triangles=True,
    bake_anim=False,
)
assert "FINISHED" in status and out.stat().st_size > 0
result = {"fbx": str(out), "bytes": out.stat().st_size, "xyz": list(obj.dimensions)}
```

Adapta el nombre. Verifica desde el host la ruta devuelta. Copia el FBX a
`UnityProject/Assets/ValleNevado/Models/` de trabajo. Para actualizar un asset
existente conserva su `.meta` y comprueba antes qué prefabs lo referencian.

## 2. Importar y montar el módulo

En C# de Editor (`using UnityEditor; using UnityEngine;`), `path` es la ruta
Unity `Assets/…fbx` de la copia. Aplica el ajuste **antes** de obtener la malla:

```csharp
var imp = (ModelImporter)AssetImporter.GetAtPath(path);
imp.globalScale = 1f;
imp.useFileScale = true;
imp.bakeAxisConversion = false;
imp.isReadable = true;
imp.importAnimation = false;
imp.addCollider = false;
imp.materialImportMode = ModelImporterMaterialImportMode.None;
imp.SaveAndReimport();
var model = AssetDatabase.LoadAssetAtPath<GameObject>(path);
var mesh = model.GetComponentInChildren<MeshFilter>().sharedMesh;
Debug.Log($"{mesh.name}: {mesh.bounds.size}, centro {mesh.bounds.center}, legible {mesh.isReadable}");
```

Con estos ajustes, la esquina marcada `(0.30, 2, 0.50)` llegó como
`(-0.30, 0.50, -2)`. Activar `bakeAxisConversion` en Unity cambió el signo de
X y Z frente a esta receta. Sin `bake_space_transform` en Blender, la prueba
dejó unos 90° de corrección en el prefab: usar solo `sharedMesh` perdía ese giro.
Comprueba `mesh.bounds` y la transformación del `MeshFilter` respecto a la raíz,
no solo `Renderer.bounds` (caja mundial que cambia al girar).

```text
Terrain / MapObjects
└── VN_Box_04   CustomMapObject: surfaceType=Jib, intendedUpMethod=LocalBody
    ├── Visual    localPosition=(0,0,0), MeshFilter.sharedMesh + MeshRenderer
    └── Contacto  localPosition=(0,0.25,0), BoxCollider.center=(0,0,0)
                  BoxCollider.size=(0.60,0.50,4.00)
```

Usa `SetParent(parent, false)`, rotación local identidad y escala uno en los
hijos. Coloca e inclina la raíz sobre la nieve. Si el pivote de otra malla está
en su centro, ajusta `Visual` según sus límites; evita sumar dos veces los 25 cm.
Compara `Visual.TransformPoint(mesh.bounds.center)` y `Contacto.TransformPoint(box.center)`
en este ejemplo, también después de girar. Los cantos redondeados de la malla
pueden quedar fuera de la colisión simplificada; comprueba el plano superior.

## 3. Materiales y lectura del mapa

- Crea materiales Unity persistentes. `Custom/CustomObjectUnlit` usa `_BaseMap`
  y `_BaseColor`. `Custom/CustomObjectLit` añade `_MetallicMap`, `_RoughnessMap`,
  `_NormalMap` y `_EmissionMap`. Elige sRGB para color, lineal para datos y
  tipo **Normal map** para normales. Revisa UV0, normales y tangentes en Unity.
- Lit lee **R** de metal y rugosidad. Con mapas usa como punto de partida
  `_Metallic=0` y `_Smoothness=0`: el shader suma los escalares a metal y
  `1 − rugosidad`. Ajusta `_EmissionColor` para que se vea la emisión. Revisa
  recorte alfa y transparencias en el juego.
- Para validar con `-nographics` usa texturas legibles sin compresión ni Crunch
  en la prueba. `TextureData` puede recurrir a `Graphics.Blit` para capturar
  píxeles. Comprueba muestras de la textura recuperada además de su referencia.
- Guarda y reabre la **escena de trabajo** antes de exportar. Para leer un archivo
  de pruebas fuera de la carpeta del juego, usa este fragmento en una escena
  vacía aislada, con `file` absoluto y `using Jibbers.MapTools;`:

```csharp
var reader = new global::JsonSerializer();
reader.Begin(false, System.IO.File.ReadAllText(file));
var map = new MapData();
map.Serialize(reader);
reader.Close();
var importer = new GameObject("Revision").AddComponent<MapImporter>();
var so = new SerializedObject(importer);
so.FindProperty("material").objectReferenceValue = AssetDatabase.LoadAssetAtPath<Material>(
    "Packages/fun.jibbers.map-tools/Materials/SnowTerrain.mat");
so.FindProperty("customObjectMaterial").objectReferenceValue = null;
so.FindProperty("customObjectUnlitMaterial").objectReferenceValue = null;
so.ApplyModifiedPropertiesWithoutUndo();
importer.SpawnMap(map);
```

`Assets/Editor/ValleNevadoTools.cs` asignaba nieve también a las plantillas
custom al revisar esta versión. Si aparece `Custom/BasicSnowTerrain` sin
`_BaseMap`, comprueba esas dos referencias: en `null`, `MapImporter` elige
Lit/Unlit. Mantén el material de terreno. El fallo afecta a esa importación local.

Contrasta `map.chunks[i].customObjects`, `meshLibrary`, `textureLibrary` y los
componentes reconstruidos. En objetos propios normales de 0.5, el exportador
escribe posición y rotación **mundiales** en campos llamados `localPosition` y
`localRotation`; para colliders la posición ya incluye el centro transformado.
No apliques otra vez la transformación de la raíz ni ese desplazamiento.
No extrapoles esto a prototipos de árboles. La reimportación reconstruye
componentes, no la jerarquía original de autoría.

**Prueba local de referencia:** dos instancias, una con rotación `(5°,35°,0°)`,
una malla, una textura de color 8×8, dos contactos `Jib`. Tras guardar y reabrir
la escena de autoría, exportar y llamar a `SpawnMap`, se recuperaron dimensiones,
alineación, shader y píxeles de prueba. Esto comprueba datos, no el deslizamiento.
