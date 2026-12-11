# Letralia TOP10

**La cima de la ficción editada en España, 2001-2025** · *The top of fiction published in Spain, 2001–2025*

Letralia TOP10 es una plataforma web estática y bilingüe (español e inglés) que enseña las obras de ficción editadas en España entre 2001 y 2025 que están en el 10 % superior de su tema y periodo en Goodreads, las bibliotecas públicas (CCBIP), las universitarias (REBIUN) o Wikipedia, con sus autores y editoriales: 36.226 obras, 4.513 autores y 453 editoriales. Es abierta y no pide registro.

*Letralia TOP10 is a static, bilingual (Spanish and English) website showing the works of fiction published in Spain between 2001 and 2025 that sit in the top 10% of their subject and period on Goodreads, public libraries (CCBIP), university libraries (REBIUN) or Wikipedia, with their authors and publishers.*

- **Web**: [https://letralia.github.io/letralia-top10/](https://letralia.github.io/letralia-top10/)
- **DOI de la web / Website DOI**: v1.0 [https://doi.org/10.5281/zenodo.25082008](https://doi.org/10.5281/zenodo.25082008) · todas las versiones / all versions [https://doi.org/10.5281/zenodo.25082007](https://doi.org/10.5281/zenodo.25082007)
- **Datos / Data**: [https://doi.org/10.5281/zenodo.25079749](https://doi.org/10.5281/zenodo.25079749)
- **Proyecto / Project**: LETRAL-IA, [letralia.eu](https://letralia.eu)

## Equipo de desarrollo / Development team

- Daniel Torres-Salinas, Universidad de Granada
- Ana Gallego Cuiñas, Universidad de Granada

Proyecto de I+D+i LETRAL-IA «Tecnologías del escritor: producción, circulación y recepción de la cultura literaria en la era de la inteligencia artificial» (PID2023-152400OB-I00), financiado por MICIU/AEI/10.13039/501100011033 y por FEDER, UE.

## Qué hay en este repositorio

| Carpeta | Contenido |
| --- | --- |
| `index.html` | Entrada: lleva a la versión en español o en inglés según el idioma del navegador. |
| `es/`, `en/` | Las páginas de cada idioma. Son carcasas idénticas; todo lo pinta `assets/app.js`. |
| `assets/` | Código (`app.js`), estilos (`estilos.css`), logotipos y portadas de las publicaciones. |
| `datos/` | Los datos que lee la web: los seis CSV del depósito de Zenodo y tres auxiliares (`resumen.json`, `buscador.csv`, `mapa.json`). |

La web no necesita compilación ni servidor propio: se publica tal cual con GitHub Pages. Para verla en local hace falta un servidor (por ejemplo `python -m http.server` en esta carpeta), porque el navegador no deja leer los CSV abriendo los HTML desde el disco.

El mapa de la sección Visualización usa las siluetas de países de Natural Earth (dominio público). Las tipografías (EB Garamond y Unbounded) se cargan desde Google Fonts.

## Licencia / Licence

[CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). Puedes consultar y compartir el contenido tal como está, citando la fuente. No está permitido el uso comercial ni crear obras derivadas. Letralia TOP10 es un proyecto de investigación sin ánimo de lucro y sin ninguna intención comercial. Los logotipos institucionales pertenecen a sus titulares. Ver [`LICENSE`](LICENSE).

## Cómo citar / How to cite

Torres-Salinas, D. y Gallego Cuiñas, A. (2026). Letralia TOP10: la cima de la ficción editada en España, 2001-2025 [plataforma web], versión 1.0. Proyecto LETRAL-IA, Universidad de Granada. Zenodo. https://doi.org/10.5281/zenodo.25082008

## Uso de inteligencia artificial

La web se ha diseñado y programado con la asistencia de modelos de inteligencia artificial generativa de Anthropic (Claude), a través de Claude Code, en noviembre y diciembre de 2026. Ninguna cifra procede de un modelo de lenguaje. Los autores son los responsables del contenido. La declaración completa está en la página «Acerca de».
