# La Liga del Desayuno · Biblioteca

La biblioteca web de la campaña: novelas y audiolibros de nuestras sesiones de D&D, en español e inglés. Es una PWA — se abre desde un enlace, se puede instalar en la pantalla principal y el audiolibro suena con la pantalla bloqueada.

## Cómo se usa

- **Estante:** `library.json` lista los libros. Cada libro es un archivo `<id>.book.json` en la raíz del repo.
- **Leer:** el avance se guarda en el dispositivo de cada lector (localStorage), por idioma.
- **Escuchar:** el audio se transmite desde Google Drive (enlaces dentro de cada `.book.json`); la carpeta de Drive debe estar compartida como «cualquiera con el enlace puede ver».

## Cómo se agrega un libro nuevo

1. Victor sube el archivo `<id>.book.json` a la raíz del repo (pestaña **Add file → Upload files**).
2. K agrega la entrada `{ "id": ..., "data": "<id>.book.json" }` a `library.json` y empuja el cambio. El libro aparece solo en el estante.

K mantiene la plataforma (lector, reproductor, diseño). El contenido de cada libro lo aporta su autor.

## Publicación

GitHub Pages: **Settings → Pages → Deploy from a branch → main / (root)**. La dirección queda como `https://citoria11.github.io/la-liga-del-desayuno/`.
