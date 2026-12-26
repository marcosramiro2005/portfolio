# Portfolio de Marcos Ramiro

Currículum en 3D: un edificio full stack modelado en Blender y mostrado con Three.js. Sin compilación ni dependencias que instalar.

## Verlo en local

    python3 -m http.server 8000

Abre http://localhost:8000. Con doble clic en `index.html` el navegador bloquea la carga del modelo.

## Publicarlo en GitHub Pages

1. Crea un repositorio público llamado `portfolio` y sube el contenido de esta carpeta.
2. En Settings > Pages, elige "Deploy from a branch", rama `main`, carpeta `/ (root)`.
3. Quedará en https://marcosramiro2005.github.io/portfolio/

Si usas otro nombre de repositorio, cambia la URL de `og:image` en `index.html`.

## Archivos

- `index.html`: textos y estilos.
- `escena.js`: cámara, animaciones e interacción.
- `torre/`: geometría (JSON), luz de día y de noche (`_n`) calculada en Blender y los tres cielos generados con ForgeGUI.
- `portada.jpg`: imagen para la vista previa del enlace.
