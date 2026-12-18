# Visor RA — Ediciones Alborada

Experiencia de **realidad aumentada en el navegador (WebAR)** para libros impresos: el alumno o maestro abre un enlace, permite el acceso a la cámara y apunta a la página completa del libro marcada para RA. Sin instalar aplicaciones.

> La RA reconoce la **página completa** del libro (no un código QR). Cada libro puede tener hasta **20 páginas** con RA. Un QR, si se imprime, solo sirve como puerta de entrada al enlace.

Esta versión pública es material de **demostración** para asesores y maestros, y sirve para mostrar el funcionamiento de la RA y dar peso a las aplicaciones completas de RA y RV para descargar. No subir libros completos ni material interno a este repositorio.

## Cómo se usa

1. Abre el enlace publicado de la experiencia (GitHub Pages) en el celular o en la computadora.
2. Permite el acceso a la cámara cuando el navegador lo pida.
3. Apunta la cámara a la página del libro marcada para RA. El modelo 3D aparece sobre la página.
4. Desde el índice (☰) puedes ver qué páginas tienen RA; al tocar una, la app te pide apuntar la cámara a esa página. El contenido (tarjeta, audio y paleta) solo se muestra cuando esa página es detectada.
5. Con el botón **i** ves la descripción de la página escaneada y con **🔊** escuchas su audio. Si todavía no escaneas ninguna página, la app te pide escanear una primero.

### Controles

| Acción | Celular / pantalla táctil | Computadora |
|---|---|---|
| Girar el modelo | Arrastrar con un dedo (horizontal y vertical) | Clic + arrastrar |
| Agrandar / achicar | Pellizcar con dos dedos | Scroll |
| Girar con dos dedos | Girar dos dedos sobre la pantalla | — |
| Reiniciar vista y escala | Doble toque o botón ↺ | Doble clic o botón ↺ |

## Tecnología

- [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 — reconocimiento de imagen (la página del libro) en el navegador.
- [A-Frame](https://aframe.io/) 1.5.0 — escena 3D sobre la cámara.
- HTML, CSS y JavaScript sin framework. Todo el contenido se define en `catalogo.json`: agregar páginas o libros es agregar datos, no reescribir código.

## Estructura del proyecto

```
index.html        Interfaz: índice, tarjeta informativa, audio, paleta y avisos
styles.css        Estilos de la interfaz
app.js            Lógica: carga del catálogo, escena RA, gestos y variantes
catalogo.json     Libros y páginas disponibles
libros/
  robotic-plus-1/
    manzana-pg-51.mind          Archivo de reconocimiento de páginas (.mind)
    modelos/manzana-pg-51.glb   Modelo 3D de la página 51
    audios/manzana-pg-51.mp3    Audio de la página 51
    texturas/                   Texturas PNG de las variantes de color
```

## Parámetros del enlace

La experiencia acepta parámetros para abrir directamente un libro y una página:

```
?libro=robotic-plus-1&pag=51
```

- `libro`: clave del libro en `catalogo.json`. Si se omite, se usa el primer libro del catálogo.
- `pag`: página inicial del índice. Si se omite, se usa la primera página del libro.

## Cómo agregar un libro o una página

1. **Prepara las imágenes de las páginas** que tendrán RA (la página completa, tal como se imprime).
2. **Genera el archivo `.mind`** con el compilador de MindAR (Image Targets Compiler): sube las imágenes **en el mismo orden** en que las declararás en el catálogo y descarga el `.mind` resultante. El orden importa: la primera imagen es `targetIndex: 0`, la segunda `targetIndex: 1`, y así sucesivamente.
3. **Coloca los archivos** en `libros/<id-del-libro>/`: el `.mind`, los modelos `.glb`, los audios `.mp3` y las texturas `.png`.
4. **Declara el libro en `catalogo.json`** siguiendo el formato de abajo.
5. **Publica** los cambios (GitHub Pages) y prueba con la página física: detección, escala, luz, gestos, audio y variantes.

### Formato de `catalogo.json`

```json
{
  "robotic-plus-1": {
    "titulo": "RoboTic Plus 1",
    "targetsFile": "libros/robotic-plus-1/manzana-pg-51.mind",
    "paginas": [
      {
        "id": "51",
        "etiqueta": "Pag-51",
        "targetIndex": 0,
        "titulo": "Manzana",
        "descripcion": "Texto de la tarjeta informativa de esta página.",
        "modelo": "libros/robotic-plus-1/modelos/manzana-pg-51.glb",
        "audio": "libros/robotic-plus-1/audios/manzana-pg-51.mp3",
        "rotacionInicial": "90 0 0",
        "escalaInicial": 0.6,
        "escalaMin": 0.2,
        "escalaMax": 5.0,
        "mallaEditable": "manzana",
        "variantes": [
          { "color": "#E63946", "textura": "libros/robotic-plus-1/texturas/texturaRoja1.png" },
          { "color": "#F4A261", "textura": "" }
        ]
      }
    ]
  }
}
```

| Campo | Qué es |
|---|---|
| `titulo` (libro) | Nombre visible del libro. |
| `targetsFile` | Ruta del archivo `.mind` con las páginas reconocibles del libro. |
| `id` | Número o identificador de la página (se usa en el parámetro `pag`). |
| `etiqueta` | Texto que se muestra en el índice (ej. `Pag-51`). |
| `targetIndex` | Posición de la página dentro del `.mind` (empieza en 0). |
| `titulo` / `descripcion` | Contenido de la tarjeta informativa al escanear la página. |
| `modelo` | Ruta del modelo 3D (`.glb`). |
| `audio` | Ruta del audio (`.mp3`). Se descarga solo cuando se toca el botón de audio. |
| `rotacionInicial` | Rotación inicial del modelo en grados (`"x y z"`). |
| `escalaInicial` / `escalaMin` / `escalaMax` | Escala al aparecer y límites del zoom. |
| `mallaEditable` | Nombre (o parte del nombre) de la malla del modelo que recibe las variantes de color/textura. |
| `variantes` | Paleta de colores de la página. Cada variante lleva `color` (el círculo de la paleta) y `textura`: ruta a un PNG, o `""` para aplicar el color sólido. Se pueden mezclar libremente: 5 texturas, 5 colores sólidos o cualquier combinación. |

Las texturas de las variantes se precargan en segundo plano cuando el modelo termina de cargar, para que el cambio de color se vea al instante. Mientras algo carga, la app muestra el indicador «Cargando modelo 3D…» o «Aplicando textura…».

## Problemas frecuentes

- **No pide permiso de cámara o sale un error al abrir:** cierra la pestaña por completo y vuelve a abrir el enlace; el navegador puede tener guardada una versión anterior. La cámara solo funciona en enlaces seguros (HTTPS), como el publicado en GitHub Pages.
- **No detecta la página:** apunta a la página completa, con buena luz y sin reflejos; evita tapar la página con las manos.
- **El modelo se ve muy grande, chico o oscuro:** ajusta `escalaInicial` de esa página en `catalogo.json`. La luz de la escena ya aplica para todos los modelos.
- **El cambio de textura tarda la primera vez:** es la descarga del PNG; después queda precargado y el cambio es inmediato.

## Estado actual

- Libro de demostración: **RoboTic Plus 1**, página 51 (Manzana), con modelo 3D, audio, tarjeta informativa, índice y variantes de color/textura.
- Pendiente: carga diferida de modelos cuando un libro tenga muchas páginas, variantes naranja/morado como juego de colores, analítica mínima de escaneos y QR de entrada por libro.
