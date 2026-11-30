# HomeMenu

🇬🇧 [Read in English](README.md)

Un menú de inicio estilo consola para **Ryujinx** en Linux. Eliges un juego con el mando y se abre en pantalla completa. Cuando lo cierras, vuelves al menú.

No tiene relación con Nintendo ni con el proyecto Ryujinx. HomeMenu no incluye ni descarga juegos, keys ni firmware: solo muestra los juegos que ya agregaste en Ryujinx.

**[⬇ Descargar la última AppImage](https://github.com/NexusONtheline/HomeMenu/releases/latest)** · 🎬 El video de presentación está en la misma página de descarga.

| Clásico | Cristal |
|---|---|
| ![Diseño clásico](docs/classic.jpg) | ![Diseño cristal](docs/glass.jpg) |
| **Arte grande** | **Editor de temas** |
| ![Diseño arte grande](docs/art.jpg) | ![Editor de temas](docs/editor.jpg) |

## Funciones

- **3 diseños:** *Clásico* (la fila de juegos con botones redondos de siempre), *Cristal* (barra lateral, panel de información y carpetas) y *Arte grande* (el arte del juego elegido ocupa toda la pantalla).
- **8 temas listos para usar** y un **editor de temas**. Puedes cambiar el diseño, el modo claro u oscuro, el color de selección, el fondo, el tamaño de los juegos y de la letra, las esquinas y el desenfoque del cristal, y guardar tus propios temas.
- **Fondos personalizados:** degradados, el arte del juego elegido o tu propia imagen.
- **Widgets que puedes mover a donde quieras:** usuario, hora, fecha, batería, internet, mando, tiempo total jugado, último juego, una nota y botones de ayuda.
- **Favoritos y carpetas.** Pulsa **X** sobre un juego para agregarlo.
- **Animación de juego nuevo:** cuando agregas un juego en Ryujinx, aparece en HomeMenu como un cartucho que entra girando, con una etiqueta "NUEVO" hasta que lo selecciones (se puede apagar en Ajustes).
- **Hecho para el mando:** funciona con mandos de Xbox, PlayStation y Nintendo, con opción de intercambiar A/B para mandos de Nintendo. También funciona con teclado y ratón.
- **El botón Home/Guía cierra el juego** y te devuelve al menú.
- **Portadas y nombres automáticos** a partir del Title ID. Lo lee desde dentro del NSP, así que funciona aunque el archivo no tenga `[TitleID]` en el nombre.
- **Español e inglés.**
- **"Modo consola" opcional:** abre HomeMenu al iniciar sesión.

## Requisitos

- Linux x86_64
- [Ryujinx](https://ryujinx.app) (Ryubing) configurado con tus propias keys y firmware, abierto al menos una vez y con tus carpetas de juegos agregadas. Sirve instalado normal, como AppImage o en Flatpak.
- Conexión a internet la primera vez, para descargar las portadas (después quedan guardadas).

## Instalación

1. Descarga `HomeMenu-x.y.z-x86_64.AppImage`.
2. Dale permiso de ejecución: clic derecho → Propiedades → *Permitir ejecutar como programa*, o en una terminal `chmod +x HomeMenu-*.AppImage`.
3. Ábrela con doble clic.

Si no encuentra Ryujinx o tus juegos, entra en **⚙ Ajustes**. Ahí puedes elegir el programa de Ryujinx, su carpeta de datos o agregar más carpetas de juegos.

## Controles

| Mando | Teclado | Acción |
|---|---|---|
| A | Enter | Jugar / aceptar |
| B | Esc | Atrás |
| X | X | Opciones del juego (favorito, carpetas) |
| Y | Y | Todos los juegos |
| LB / RB | Q / E | Cambiar de pestaña en *Todos los juegos* |
| Home / Guía | — | Mientras juegas: cerrar el juego y volver al menú |
| — | F11 | Pantalla completa sí/no |

También puedes hacer clic derecho sobre un juego para ver sus opciones.

## Solución de problemas

**La AppImage no abre (Ubuntu 22.04 o más nuevo y similares).** Instala FUSE 2: `sudo apt install libfuse2t64` (o `libfuse2`).

**Sale "The SUID sandbox helper binary was found, but is not configured correctly"** (Ubuntu 24.04 o más nuevo). Ábrela con `--no-sandbox`:
```
./HomeMenu-*.AppImage --no-sandbox
```

**El botón Home/Guía no cierra el juego.** HomeMenu necesita permiso para leer los mandos. En Ajustes → Mando puedes ver si funciona. Para arreglarlo:
```
sudo usermod -aG input $USER
```
Luego cierra sesión y vuelve a entrar. Cerrar la ventana de Ryujinx también funciona siempre.

**Ryujinx pide actualizar y luego se cierra (Arch/CachyOS).** Si instalaste Ryujinx desde el AUR (`ryujinx-bin`), su actualizador interno no puede escribir en las carpetas del sistema. Actualízalo con tu gestor de paquetes (`paru -Syu` / `yay -Syu`) cuando el AUR tenga la versión nueva. HomeMenu sigue funcionando aunque Ryujinx se actualice.

**En un mando de Nintendo, el botón A funciona como "Atrás".** Ajustes → Mando → *Botón de aceptar* → *A derecha (Nintendo)*.

**Steam Deck:** en el Modo Escritorio, agrega la AppImage a Steam como *Juego que no es de Steam*. Así la puedes abrir desde el Modo Juego.

## Dónde se guardan las cosas

- Ajustes, temas y carpetas: `~/.config/menu-switch/config.json`
- Tus fondos: `~/.local/share/menu-switch/fondos/`
- Portadas guardadas: `~/.cache/menu-switch/`

## Compilar desde el código

```
npm install
npm start          # abrir
npm run dist       # crear la AppImage en dist/
```

## Cómo se hizo

No soy programadora profesional. La idea y el diseño son míos, probé todo en mi computadora y decidí qué cambiar. El código se escribió con ayuda de una IA (Claude). El video de presentación y su música también se generaron con código.

## Licencia

MIT
