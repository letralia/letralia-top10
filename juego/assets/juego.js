/* Asalto a la cima · el juego de preguntas de Letralia TOP10.
   Sin servidor ni registro: lee datos/banco.json (generado por scripts/22_juego.py) y compone las preguntas aquí.
   Cada acierto sube un campamento. Dos ascensiones: la Colina (10 preguntas) y la Gran cima (25), que da la Credencial Letralia. */
(() => {
  'use strict';

  let PLAT = 'https://letralia.github.io/letralia-top10/';       // si el juego va dentro de la plataforma, pasa a ser '../'
  const ASC = { colina: { n: 10, alt: 790, com: 1 }, cima: { n: 25, alt: 3396, com: 2 }, reto: { n: 10, alt: 790, com: 1 } };
  const CREDENCIAL = 20;                               // aciertos (de 25) que dan la Credencial Letralia en la Gran cima
  const RUTAS = ['', 'C', 'A', 'EUR', 'NAM', 'LAT'];   // mixta, clásicos, contemporáneos y tres zonas
  let N = 10;                                          // preguntas de la partida en curso
  const Q = new URLSearchParams(location.search);
  const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  let LANG = ['es', 'en'].includes(Q.get('lang')) ? Q.get('lang') : (lee('ac.lang') || 'es');
  const DENTRO = Q.has('dentro') && window.self !== window.top;       // incrustado en la página «Juego» de la plataforma
  if (DENTRO) document.documentElement.classList.add('dentro');
  const arriba = () => { try { if (DENTRO) window.frameElement.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0); } catch (e) { /* otro origen */ } };

  /* ---------- textos ---------- */
  const TX = {
    es: {
      nombre: 'Asalto a la cima', titulo: 'Asalto a la <span class="cima">cima</span>', ante: 'El juego de Letralia TOP10',
      entrada: '¿Tan leído te crees? Sube y demuéstralo.',
      asc: 'Elige tu ascensión', a: { colina: ['La Colina', 'Sube a la Alhambra en 10 preguntas.'], cima: ['La Gran cima', `Corona el Veleta en 25 preguntas. Con ${CREDENCIAL} aciertos, Credencial Letralia.`], reto: ['Reto del día', 'Las mismas 10 preguntas para todo el mundo.'] },
      ruta: 'Elige la ruta', r: { '': ['Estándar', 'De todo: todas las épocas y todos los países.'], C: ['Clásicos', 'Autores nacidos antes de 1915: de Homero a Orwell.'], A: ['Contemporáneos', 'Autores nacidos desde 1915: de Salinger a Sarah J. Maas.'], EUR: ['Europa', 'Autores europeos, con España incluida.'], NAM: ['Norteamérica', 'Autores de Estados Unidos y Canadá.'], LAT: ['Latinoamérica', 'De García Márquez a Mariana Enriquez.'] },
      retoHoy: f => `Reto del ${f}.`, hecho: (a, p) => `Hecho hoy: ${a}/10 · ${p} puntos`, tienes: 'Credencial conseguida',
      jugar: '¡A escalar!', reglas: (n, c) => [`${n} preguntas`, `${c * 2} comodines`, 'cada vez más difícil'], salir: 'Salir', sonido: 'Sonido', plataforma: 'Ir a Letralia TOP10',
      pie: 'Datos: Letralia TOP10, versión 1.0. Las cifras de GD cuentan la obra en todas sus lenguas y ediciones; los préstamos son de bibliotecas públicas (CCBIP).',
      preg: i => `${i} / ${N}`, puntos: 'puntos', racha: n => `Racha ×${n}`, altitud: 'Altitud', campo: a => `Campamento ${a} de ${N}`,
      comodines: 'Ana te ayuda', mitad: '50 %', mas: '+10 s',
      tipo: { quien: 'Autoría', cual: 'Bibliografía', donde: 'Geografía', masmenos: 'Más o menos', brilla: '¿Dónde destaca?', nacio: 'Generaciones', decada: 'La década', intruso: 'El intruso', verdad: '¿Verdadero o falso?', cifra: 'La cifra', masautor: 'Pesos pesados' },
      q: {
        quien: t => `¿Quién escribió <cite>${t}</cite>?`, cual: a => `¿Cuál de estos libros es de ${a}?`, donde: a => `¿De qué país es ${a}?`,
        cc: '¿Cuál se ha prestado más en las bibliotecas públicas?', gd: '¿Cuál tiene más valoraciones de lectores en GD?',
        brilla: (t, a) => `¿Dónde destaca más <cite>${t}</cite>, de ${a}?`, brillaSub: 'Comparada con las obras de su mismo tema y periodo.',
        opGd: 'Entre los lectores de GD', opGdS: 'Lectura social', opCc: 'En las bibliotecas públicas', opCcS: 'Préstamos',
        nacio: '¿Quién nació antes?', decada: a => `¿En qué década nació ${a}?`, dec: d => `Años ${d}`, intruso: a => `Tres de estos libros son de ${a}. ¿Cuál no?`,
        verdadSub: '¿Verdadero o falso?', si: 'Verdadero', no: 'Falso',
        vAutor: (t, a) => `<cite>${t}</cite> es de ${a}.`, vPais: (a, p) => `${a} es de ${p}.`, vCifra: (t, n) => `<cite>${t}</cite> supera los ${n} préstamos en las bibliotecas públicas.`,
        cifraCc: t => `¿Cuántos préstamos suma <cite>${t}</cite> en las bibliotecas públicas?`, cifraGd: t => `¿Cuántas valoraciones tiene <cite>${t}</cite> en GD?`, unos: n => `Unos ${n}`,
        masCc: '¿Quién suma más préstamos en las bibliotecas públicas con todas sus obras?', masGd: '¿Quién suma más valoraciones en GD con todas sus obras?',
      },
      correcto: 'Correcto', fallo: 'Fallo.', tiempo: 'Se acabó el tiempo.',
      era: x => `Era ${x}.`, sig: 'Siguiente', fin: 'Ver hasta dónde llegué', tecla: 'o pulsa Intro', ficha: 'Ver la ficha en Letralia TOP10 →',
      d: {
        obra: (gd, cc) => `${gd} valoraciones en GD · ${cc} préstamos en bibliotecas públicas.`, obraGd: gd => `${gd} valoraciones en GD.`,
        autor: (p, nac, t) => `${p}${nac ? `, ${nac}` : ''}. Su obra más leída: <i>${t}</i>.`,
        veces: { cc: x => `Se ha prestado ${x} veces más.`, gd: x => `Tiene ${x} veces más valoraciones.` }, alreves: (a, b) => `En GD es al revés: ${a} valoraciones frente a ${b}.`,
        brilla: (gp, cp) => `Percentil ${gp} en GD y ${cp} en bibliotecas públicas.`, anios: n => `Entre el primero y el último hay ${n} años.`,
        de: (t, a) => `<b>${t}</b> es de ${a}.`, exacto: { cc: n => `Exactamente, ${n} préstamos.`, gd: n => `Exactamente, ${n} valoraciones.` },
        suma: (a, n, u) => `<b>${a}</b> suma ${n} ${u} con todas sus obras.`, un: { cc: 'préstamos', gd: 'valoraciones' },
      },
      ana: { nombre: 'Mini Ana', empieza: ['Vamos allá. Yo te animo.', 'Paso a paso, que hay cuesta.'], ok: ['¡Esa era!', 'Muy bien leído.', '¡Sube, sube!', 'Así se hace.'], racha: ['¡Vas en racha!', '¡Imparable!', 'Esto ya es nivel.'],
        mal: ['Uy, resbalón.', 'Tranqui, a por la siguiente.', 'Esa era de nota.', 'Nos pasa a todos.'], tiempo: '¡Se te fue el tiempo!', apuro: '¡Corre, corre!', mitad: 'Te quito dos falsas.', mas: 'Diez segundos más. Respira.',
        falta: n => (n === 1 ? '¡Te falta una para la credencial!' : `¡Te faltan ${n} para la credencial!`), cred: '¡Credencial conseguida!',
        pista: { cc: 'Pista: en bibliotecas arrasan lo infantil y los autores de aquí.', gd: 'Pista: GD es muy anglosajón.', brilla: 'Pista: si el autor es de aquí, suele ganar la biblioteca.', cifra: 'Piensa en órdenes de magnitud.' },
        fin: ['Hay que leer más…', 'Calentando. ¿Otra?', 'Nada mal. Repite y subes.', 'Muy bien. Casi arriba.', '¡A un paso de la cima!', '¡Cima! Chapó.'] },
      rangos: ['Campo base', 'Refugio', 'Collado', 'Arista', 'Antecima', '¡Cima!'],
      aciertos: 'aciertos', metros: 'metros', mejor: p => `Tu mejor marca en esta ruta: ${p} puntos.`, record: '¡Nueva mejor marca!',
      practica: 'Ya hiciste el reto de hoy: esta partida es de práctica y no cambia tu resultado.',
      otra: 'Otra ascensión', cambiar: 'Cambiar de ruta', compartir: 'Compartir', copiado: 'Copiado al portapapeles.', repaso: 'Repaso de la ascensión',
      comp: (modo, a, m, p) => `Asalto a la cima · ${modo}\n⛰️ ${a}/${N} · ${m} m · ${p} puntos`,
      cred: { titulo: 'Credencial Letralia', ganada: '¡Te has ganado la Credencial Letralia!', falta: n => `Te han faltado ${n} para la Credencial Letralia. Hacen falta ${CREDENCIAL} aciertos.`, nombre: 'Tu nombre para la credencial', pon: 'Escribe tu nombre', bajar: 'Descargar credencial',
        otorga: 'Se otorga a', anon: 'Alpinista de la lectura', por: (a, p) => `por coronar la Gran cima con ${a} de 25 aciertos y ${p} puntos.`, rutaDe: r => `Ruta: ${r}`, num: 'N.º', nota: 'El nombre no sale de tu dispositivo.' },
    },
    en: {
      nombre: 'Summit push', titulo: 'Summit <span class="cima">push</span>', ante: 'The Letralia TOP10 game',
      entrada: 'Think you are that well read? Climb and prove it.',
      asc: 'Choose your climb', a: { colina: ['The Hill', 'Climb to the Alhambra in 10 questions.'], cima: ['The Great Summit', `Reach the Veleta in 25 questions. Get ${CREDENCIAL} right for the Letralia Credential.`], reto: ['Daily challenge', 'The same 10 questions for everyone.'] },
      ruta: 'Choose the route', r: { '': ['Standard', 'Everything: all periods and all countries.'], C: ['Classics', 'Authors born before 1915: from Homer to Orwell.'], A: ['Contemporary', 'Authors born from 1915 on: from Salinger to Sarah J. Maas.'], EUR: ['Europe', 'European authors, Spain included.'], NAM: ['North America', 'Authors from the United States and Canada.'], LAT: ['Latin America', 'From García Márquez to Mariana Enriquez.'] },
      retoHoy: f => `Challenge of ${f}.`, hecho: (a, p) => `Done today: ${a}/10 · ${p} points`, tienes: 'Credential earned',
      jugar: 'Climb!', reglas: (n, c) => [`${n} questions`, `${c * 2} lifelines`, 'harder as you climb'], salir: 'Leave', sonido: 'Sound', plataforma: 'Go to Letralia TOP10',
      pie: 'Data: Letralia TOP10, version 1.0. GD figures count the work in all its languages and editions; loans are from public libraries (CCBIP).',
      preg: i => `${i} / ${N}`, puntos: 'points', racha: n => `Streak ×${n}`, altitud: 'Altitude', campo: a => `Camp ${a} of ${N}`,
      comodines: 'Ana helps', mitad: '50%', mas: '+10 s',
      tipo: { quien: 'Authorship', cual: 'Bibliography', donde: 'Geography', masmenos: 'Higher or lower', brilla: 'Where does it shine?', nacio: 'Generations', decada: 'The decade', intruso: 'Odd one out', verdad: 'True or false?', cifra: 'The figure', masautor: 'Heavyweights' },
      q: {
        quien: t => `Who wrote <cite>${t}</cite>?`, cual: a => `Which of these books is by ${a}?`, donde: a => `Which country is ${a} from?`,
        cc: 'Which one has been borrowed more from public libraries?', gd: 'Which one has more reader ratings on GD?',
        brilla: (t, a) => `Where does <cite>${t}</cite>, by ${a}, stand out more?`, brillaSub: 'Compared with works of the same subject and period.',
        opGd: 'Among GD readers', opGdS: 'Social reading', opCc: 'In public libraries', opCcS: 'Loans',
        nacio: 'Who was born first?', decada: a => `In which decade was ${a} born?`, dec: d => `${d}s`, intruso: a => `Three of these books are by ${a}. Which one is not?`,
        verdadSub: 'True or false?', si: 'True', no: 'False',
        vAutor: (t, a) => `<cite>${t}</cite> is by ${a}.`, vPais: (a, p) => `${a} is from ${p}.`, vCifra: (t, n) => `<cite>${t}</cite> has more than ${n} loans from public libraries.`,
        cifraCc: t => `How many public-library loans does <cite>${t}</cite> have?`, cifraGd: t => `How many ratings does <cite>${t}</cite> have on GD?`, unos: n => `About ${n}`,
        masCc: 'Who has the most public-library loans across all their works?', masGd: 'Who has the most GD ratings across all their works?',
      },
      correcto: 'Correct', fallo: 'Wrong.', tiempo: 'Time is up.',
      era: x => `It was ${x}.`, sig: 'Next', fin: 'See how high I got', tecla: 'or press Enter', ficha: 'See the profile on Letralia TOP10 →',
      d: {
        obra: (gd, cc) => `${gd} ratings on GD · ${cc} loans from public libraries.`, obraGd: gd => `${gd} ratings on GD.`,
        autor: (p, nac, t) => `${p}${nac ? `, ${nac}` : ''}. Most-read work: <i>${t}</i>.`,
        veces: { cc: x => `Borrowed ${x} times as often.`, gd: x => `It has ${x} times as many ratings.` }, alreves: (a, b) => `On GD it is the other way round: ${a} ratings against ${b}.`,
        brilla: (gp, cp) => `Percentile ${gp} on GD and ${cp} in public libraries.`, anios: n => `There are ${n} years between the first and the last.`,
        de: (t, a) => `<b>${t}</b> is by ${a}.`, exacto: { cc: n => `Exactly ${n} loans.`, gd: n => `Exactly ${n} ratings.` },
        suma: (a, n, u) => `<b>${a}</b> has ${n} ${u} across all their works.`, un: { cc: 'loans', gd: 'ratings' },
      },
      ana: { nombre: 'Mini Ana', empieza: ['Off we go. I am cheering you on.', 'Step by step, it is uphill.'], ok: ['That was it!', 'Well read.', 'Up, up!', 'That is the way.'], racha: ['You are on a streak!', 'Unstoppable!', 'Now that is level.'],
        mal: ['Oops, a slip.', 'Easy, on to the next.', 'That was a tough one.', 'Happens to all of us.'], tiempo: 'You ran out of time!', apuro: 'Quick, quick!', mitad: 'Two wrong ones gone.', mas: 'Ten more seconds. Breathe.',
        falta: n => (n === 1 ? 'One more for the credential!' : `${n} more for the credential!`), cred: 'Credential earned!',
        pista: { cc: 'Hint: libraries lend lots of children\'s books and local authors.', gd: 'Hint: GD leans heavily English-language.', brilla: 'Hint: for a Spanish author, the library usually wins.', cifra: 'Think in orders of magnitude.' },
        fin: ['More reading needed…', 'Warming up. Again?', 'Not bad. Try again and climb.', 'Very good. Nearly there.', 'One step from the top!', 'Summit! Hats off.'] },
      rangos: ['Base camp', 'Mountain hut', 'The col', 'The ridge', 'Fore-summit', 'Summit!'],
      aciertos: 'correct', metros: 'metres', mejor: p => `Your best on this route: ${p} points.`, record: 'New personal best!',
      practica: 'You already did today\'s challenge: this is a practice game and does not change your result.',
      otra: 'Climb again', cambiar: 'Change route', compartir: 'Share', copiado: 'Copied to the clipboard.', repaso: 'Climb review',
      comp: (modo, a, m, p) => `Summit push · ${modo}\n⛰️ ${a}/${N} · ${m} m · ${p} points`,
      cred: { titulo: 'Letralia Credential', ganada: 'You have earned the Letralia Credential!', falta: n => `You were ${n} short of the Letralia Credential. It takes ${CREDENCIAL} correct answers.`, nombre: 'Your name for the credential', pon: 'Type your name', bajar: 'Download credential',
        otorga: 'Awarded to', anon: 'Mountaineer of reading', por: (a, p) => `for reaching the Great Summit with ${a} of 25 correct answers and ${p} points.`, rutaDe: r => `Route: ${r}`, num: 'No.', nota: 'Your name never leaves your device.' },
    },
  };
  let T = TX[LANG];

  /* ---------- utilidades ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = v => new Intl.NumberFormat(LANG === 'es' ? 'es-ES' : 'en-GB', { useGrouping: 'always', maximumFractionDigits: 1 }).format(v);
  const pais = c => { try { return new Intl.DisplayNames([LANG], { type: 'region' }).of(c) || c; } catch (e) { return c; } };
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fechaLarga = () => new Date().toLocaleDateString(LANG === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const quieto = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Azar con semilla (el reto del día sale igual para todo el mundo)
  const semilla = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; };
  const azar = s => { let a = semilla(s)(); return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const elige = (r, l) => l[Math.floor(r() * l.length)];
  const baraja = (r, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const unicos = (l, clave) => { const v = new Set(); return l.filter(x => (v.has(clave(x)) ? false : (v.add(clave(x)), true))); };
  const redondo = v => Number(v.toPrecision(v >= 10000 ? 2 : 1));       // cifra redonda para preguntar por órdenes de magnitud

  /* ---------- iconos ---------- */
  const ICO = {
    quien: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>', cual: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    donde: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>', masmenos: '<path d="M6 20V11M12 20V4M18 20v-6"/>',
    brilla: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>', nacio: '<path d="M7 4h10M7 20h10M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8s8 3 8 8"/>',
    decada: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10.5h16M9 4v4M15 4v4"/>', intruso: '<circle cx="7" cy="7.5" r="2.6"/><circle cx="17" cy="7.5" r="2.6"/><circle cx="7" cy="17" r="2.6"/><path d="M14.5 14.5l5 5M19.5 14.5l-5 5"/>',
    verdad: '<path d="M3 12l4 4 6-8"/><path d="M15 14l5 5M20 14l-5 5"/>', cifra: '<path d="M9 4L7 20M17 4l-2 16M5 9h15M4 15h15"/>', masautor: '<path d="M3 20h18M5 20v-6h4v6M10 20V7h4v13M15 20v-9h4v9"/>',
    colina: '<path d="M3 19c3-7 6-10 9-10s6 3 9 10z"/>', cima: '<path d="M3 20l7-13 4 7 2-3 5 9z"/><path d="M10 7V3h4l-1.5 1.5L14 6h-4"/>', reto: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10.5h16M9 4v4M15 4v4"/>',
    son: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>', mudo: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    salir: '<path d="M6 6l12 12M18 6L6 18"/>', fuego: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    reloj: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2M9 3h6"/>', pico: '<path d="M3 20l7-12 4 6 2-3 5 9z"/>', sube: '<path d="M4 18l6-6 4 4 6-8"/><path d="M15 8h5v5"/>',
    sello: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 21l5-2.5 5 2.5-1.5-7"/>', baja: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  };
  const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;
  const ESTRELLA = '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>';

  /* ---------- la montaña: Sierra Nevada con el Veleta al fondo y la Alhambra delante ---------- */
  // La Colina sube a la Alhambra (Torre de la Vela); la Gran cima corona el Veleta. Se sale de Granada, a 680 m.
  const BASE = 680, ESCENA = { colina: { ini: [50, 186], fin: [139, 103], zig: 6 }, cima: { ini: [452, 186], fin: [592, 28], zig: 9 } }, TRAZOS = {};
  let TRZ = null;
  function trazado(asc) {
    if (TRAZOS[asc]) return TRAZOS[asc];
    const n = ASC[asc].n, { ini, fin, zig } = ESCENA[asc === 'cima' ? 'cima' : 'colina'], dx = fin[0] - ini[0], dy = fin[1] - ini[1], L = Math.hypot(dx, dy), px = -dy / L, py = dx / L;
    const C = Array.from({ length: n + 1 }, (_, i) => { if (i === 0) return ini; if (i === n) return fin; const t = i / n, s = (i % 2 ? 1 : -1) * zig * (1 - 0.6 * t); return [Math.round(ini[0] + dx * t + px * s), Math.round(ini[1] + dy * t + py * s)]; });
    const tr = C.map((p, i) => (i ? Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]) : 0)), largo = tr.reduce((a, b) => a + b, 0);
    return (TRAZOS[asc] = { C, largo, acum: tr.map((_, i) => tr.slice(0, i + 1).reduce((a, b) => a + b, 0)) });
  }
  let ALT = 790;
  const metros = k => Math.round(BASE + ((ALT - BASE) * k) / N);
  const almenas = (x0, x1, y) => { let d = ''; for (let x = x0; x + 4 <= x1 + 0.1; x += 8) d += `M${x} ${y}v-4h4v4`; return d; };
  const torre = (x0, x1, y) => `<path d="M${x0} 147V${y}H${x1}V147"/><path d="${almenas(x0, x1, y)}"/>`;
  function monte(k, asc) {
    TRZ = trazado(asc);
    const { C, largo, acum } = TRZ, n = C.length - 1, pts = C.map(p => p.join(',')).join(' '), cr = asc === 'cima' ? C[CREDENCIAL] : null, [fx, fy] = C[n];
    return `<svg class="monte" viewBox="0 0 760 196" role="img" aria-label="${esc(T.campo(k))}">
      <g class="sol" style="transform-origin:84px 44px"><circle cx="84" cy="44" r="14" fill="#ffb000" stroke="#000" stroke-width="2.5"/><path d="M84 20v-7M84 75v-7M60 44h-7M115 44h-7M67 27l-5-5M106 66l-5-5M101 27l5-5M62 66l5-5" stroke="#000" stroke-width="2.5" stroke-linecap="round"/></g>
      <path d="M0 188V150L60 128L120 138L170 118L215 102L262 110L318 74L372 60L420 72L462 92L500 84L548 58L592 26L606 44L618 76L668 104L720 128L760 138V188Z" fill="#e2e9fc" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M300 86L318 74L372 60L420 72L462 92L500 84L548 58L592 26L606 44L618 76L640 88L622 97L604 85L590 101L570 85L548 99L528 87L506 105L486 98L462 109L440 93L416 101L392 85L366 97L344 85L322 100Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
      <path d="M607 48l-5 36M614 70l5 40M356 100l-10 40M430 104l6 44" stroke="#000" stroke-width="1.6" stroke-linecap="round" opacity="0.18" fill="none"/>
      <text class="rotulo" x="614" y="22">VELETA · 3.396 m</text>
      <path d="M14 188Q60 152 112 147H338Q392 152 436 188Z" fill="#cdeedb" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>
      <g fill="#ffc4ad" stroke="#000" stroke-width="2" stroke-linejoin="round"><path d="M118 147V130H332V147"/><path d="${almenas(118, 332, 130)}"/>${torre(128, 150, 104)}${torre(176, 190, 118)}${torre(206, 218, 122)}${torre(236, 268, 98)}<path d="M282 147V114H324V147"/><path d="M282 120H324" fill="none"/></g>
      <path d="M245 121v-6a3 3 0 0 1 6 0v6zM255 121v-6a3 3 0 0 1 6 0v6zM136 124v-5a3 3 0 0 1 6 0v5zM296 138v-7a3.5 3.5 0 0 1 7 0v7zM308 138v-7a3.5 3.5 0 0 1 7 0v7z" fill="#000"/>
      <g fill="#00a84f" stroke="#000" stroke-width="1.8"><ellipse cx="104" cy="137" rx="4" ry="12"/><ellipse cx="163" cy="135" rx="4" ry="13"/><ellipse cx="227" cy="137" rx="3.6" ry="11"/><ellipse cx="343" cy="137" rx="4" ry="12"/><ellipse cx="357" cy="140" rx="3.6" ry="10"/></g>
      <text class="rotulo" x="225" y="170" text-anchor="middle">ALHAMBRA</text>
      <path d="M0 188H760" stroke="#000" stroke-width="2.5" stroke-linecap="round"/>
      <polyline class="ruta" points="${pts}"/>
      <polyline class="hecha" points="${pts}" stroke-dasharray="${largo.toFixed(1)}" stroke-dashoffset="${(largo - acum[k]).toFixed(1)}"/>
      ${C.slice(0, n).map((p, i) => `<circle class="campo${i <= k ? ' ok' : ''}" data-c="${i}" cx="${p[0]}" cy="${p[1]}" r="${i === 0 ? 4.6 : 2.9}"/>`).join('')}
      ${cr ? `<g class="meta-cred"><path d="M${cr[0]} ${cr[1]}v-15" stroke="#000" stroke-width="2" stroke-linecap="round"/><path d="M${cr[0] + 1} ${cr[1] - 15}h12l-3 3.5 3 3.5h-12z" fill="#ffb000" stroke="#000" stroke-width="1.7" stroke-linejoin="round"/></g>` : ''}
      <g class="bandera" style="transform-origin:${fx}px ${fy}px"><path d="M${fx} ${fy}V${fy - 19}" stroke="#000" stroke-width="2.4" stroke-linecap="round"/><path d="M${fx + 1} ${fy - 18}h17l-4.5 5 4.5 5h-17z" fill="#d61d57" stroke="#000" stroke-width="2" stroke-linejoin="round"/></g>
      <g class="escalador" style="transform:translate(${C[k][0]}px,${C[k][1]}px)"><g class="cuerpo"><circle r="9" fill="#d61d57" stroke="#000" stroke-width="2.4"/><circle cx="-3.1" cy="-1.6" r="1.4" fill="#fff"/><circle cx="3.1" cy="-1.6" r="1.4" fill="#fff"/><path d="M-3.3 2.8q3.3 3 6.6 0" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g></g>
    </svg>`;
  }
  function subeA(k, resbala) {
    const m = $('.monte'); if (!m || !TRZ) return;
    const e = $('.escalador', m), { C, largo, acum } = TRZ;
    if (resbala) { e.classList.remove('resbala'); void e.getBoundingClientRect(); e.classList.add('resbala'); return; }
    e.style.transform = `translate(${C[k][0]}px,${C[k][1]}px)`;
    $('.hecha', m).setAttribute('stroke-dashoffset', (largo - acum[k]).toFixed(1));
    const c = $(`.campo[data-c="${k}"]`, m); if (c) c.classList.add('ok');
    const a = $('#alt'); if (a) a.textContent = nf(metros(k));
  }

  /* ---------- Mini Ana: la ayudante (un muñeco, no una foto) ---------- */
  const ANA = `<svg viewBox="0 0 100 168" aria-hidden="true">
      <defs><linearGradient id="ana-pelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0.28" stop-color="#5f3a22"/><stop offset="0.7" stop-color="#8f5d34"/><stop offset="1" stop-color="#c48d50"/></linearGradient></defs>
      <path d="M50 14C37 12 25 21 21 36q-7 4-3 10q-8 5-2 11q-8 5-1 11q-7 5 0 11q-6 5 1 11q-5 5 3 11q-4 6 4 11H77q8-5 4-11q8-6 3-11q7-6 1-11q7-6 0-11q8-6-1-11q8-6-2-11q7-6-3-10C75 21 63 12 50 14Z" fill="url(#ana-pelo)" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
      <g stroke="#000" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M41 140L42 158H47L48 140ZM52 140L53 158H58L59 140Z" fill="#edc0a2"/>
        <path d="M39 158H47.5V164H36.5Q36.5 159.5 39 158ZM52.5 158H61Q63.5 159.5 63.5 164H52.5Z" fill="#cf1f2e"/>
        <path d="M43 68H57V84Q64 86 68 92L64 100H36L32 92Q36 86 43 84Z" fill="#edc0a2"/>
        <path d="M33 92Q26 104 27 120q0 4 3 4t3-4Q33 106 37 97ZM67 92Q75 102 73 113L66 116Q67 104 63 97Z" fill="#edc0a2"/>
        <path d="M37 88Q50 98 63 88L68 92L64 113L73 142H27L36 113L32 92Z" fill="#141414"/>
        <g transform="rotate(-9 62 112)"><rect x="52" y="104" width="20" height="15" rx="2" fill="#d61d57"/><path d="M56 109h12M56 113.5h8" stroke="#fff" stroke-width="1.8"/></g>
        <circle cx="70" cy="116" r="3.6" fill="#edc0a2"/>
      </g>
      <path d="M33 45C33 30 41 23 50 23C59 23 67 30 67 45C67 59 60 69 50 71.5C40 69 33 59 33 45Z" fill="#f6d3b9" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M45 21.5C37 22 29 30 30 49C32 47 31 43 34 41C33 37 37 36 38 33C39 29 44 29 46 27.5ZM45 21.5C58 19 70 28 70 49C68 47 69 43 66 41C67 37 63 36 62 33C60 28.5 52 28.5 46 27.5Z" fill="#5f3a22" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
      <path d="M24 66q-7 5-2 11q-7 5-1 11q-6 5 0 11q-4 6 1 12H36q-4-6-1-12q-5-6-1-11q-4-6 0-11q-2-6-3-11ZM76 66q7 5 2 11q7 5 1 11q6 5 0 11q4 6-1 12H64q4-6 1-12q5-6 1-11q4-6 0-11q2-6 3-11Z" fill="url(#ana-pelo)" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
      <g fill="none" stroke-linecap="round">
        <path d="M24 34q-5 5-1 10q-6 5-1 11q-5 5 0 10M27 74q-5 5-1 11q-4 5 0 11q-3 5 1 10M76 34q5 5 1 10q6 5 1 11q5 5 0 10M73 74q5 5 1 11q4 5 0 11q3 5-1 10M40 17C34 19 29 24 27 31M60 17C66 19 71 24 73 31M33 80q-3 4 0 8M67 80q3 4 0 8" stroke="#d6a56a" stroke-width="2"/>
        <path d="M29 44q-4 4-1 9q-4 4-1 9M71 44q4 4 1 9q4 4 1 9M32 94q-3 4 0 8q-2 4 1 8M68 94q3 4 0 8q2 4-1 8M17 60q3 3 2 6M83 60q-3 3-2 6M15 82q3 3 2 6M85 82q-3 3-2 6" stroke="#3d2413" stroke-width="1.4"/>
        <path d="M37 40.6Q42 37.6 47.5 39.7M52.5 39.7Q58 37.6 63 40.6" stroke="#3a2416" stroke-width="2"/>
        <path d="M50 50Q48.5 55 50.8 56.2" stroke="#c4967a" stroke-width="1.4"/>
      </g>
      <path d="M37.5 47Q42.5 42 47.5 47Q42.5 50.2 37.5 47ZM52.5 47Q57.5 42 62.5 47Q57.5 50.2 52.5 47Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/>
      <circle cx="42.5" cy="46.6" r="2.5" fill="#6e4220"/><circle cx="57.5" cy="46.6" r="2.5" fill="#6e4220"/>
      <circle cx="42.5" cy="46.6" r="1.1"/><circle cx="57.5" cy="46.6" r="1.1"/><circle cx="43.4" cy="45.7" r="0.7" fill="#fff"/><circle cx="58.4" cy="45.7" r="0.7" fill="#fff"/>
      <path d="M35.9 45.7L37.5 47Q42.5 41.8 47.5 46.8M64.1 45.7L62.5 47Q57.5 41.8 52.5 46.8" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="38" cy="55.5" r="3.2" fill="#f08f8f" opacity="0.28"/><circle cx="62" cy="55.5" r="3.2" fill="#f08f8f" opacity="0.28"/>
      <path d="M43 59.6Q46.8 58.5 50 59.9Q53.2 58.5 57 59.6Q50 62.6 43 59.6Z" fill="#cf1f2e" stroke="#7d0f18" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M43 59.6Q50 68.2 57 59.6Q50 62.6 43 59.6Z" fill="#e02a38" stroke="#7d0f18" stroke-width="0.9" stroke-linejoin="round"/>
    </svg>`;
  const anaFig = () => `<div class="ana-fig" title="${esc(T.ana.nombre)}">${ANA}</div>`;
  function anaDice(txt, gesto) {
    const d = $('#ana-dice'), fig = $('#ana .ana-fig'); if (!d) return;
    d.textContent = txt || ''; d.hidden = !txt;
    if (txt) { d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); }
    if (gesto && fig) { fig.classList.remove('gira', 'niega', 'salta'); void fig.offsetWidth; fig.classList.add(gesto); setTimeout(() => fig.classList.remove(gesto), 1000); }
  }

  /* ---------- sonido y efectos ---------- */
  const E = { asc: ASC[lee('ac.asc')] ? lee('ac.asc') : 'colina', ruta: RUTAS.includes(lee('ac.ruta')) ? lee('ac.ruta') : '', sonido: lee('ac.sonido') !== false };
  let AC = null;
  function tono(f, d, tipo = 'triangle', cuando = 0, vol = 0.11) {
    if (!E.sonido) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + cuando;
      o.type = tipo; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (e) { /* sin audio */ }
  }
  const SON = {
    clic: () => tono(520, 0.05, 'triangle', 0, 0.06), ok: () => { tono(659, 0.11); tono(880, 0.2, 'triangle', 0.09); },
    racha: () => { tono(659, 0.1); tono(880, 0.1, 'triangle', 0.08); tono(1175, 0.24, 'triangle', 0.16); },
    mal: () => { tono(208, 0.22, 'sawtooth', 0, 0.07); tono(147, 0.32, 'sawtooth', 0.13, 0.07); }, tic: () => tono(1250, 0.04, 'square', 0, 0.035),
    comodin: () => { tono(784, 0.07, 'square', 0, 0.05); tono(1175, 0.13, 'square', 0.07, 0.05); },
    cima: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tono(f, 0.26, 'triangle', i * 0.11)), fin: () => [523, 659, 784].forEach((f, i) => tono(f, 0.22, 'triangle', i * 0.13)),
  };
  const COLORES = ['var(--c-gd)', 'var(--c-cc)', 'var(--c-rb)', 'var(--c-wp)', 'var(--ambar)', 'var(--letral)'];
  function confeti(x, y, n = 26, fuerza = 1) {
    if (quieto()) return;
    const fx = $('#fx');
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i'), ang = Math.random() * Math.PI * 2, d = (50 + Math.random() * 150) * fuerza;
      e.className = 'confeti';
      e.style.cssText = `left:${x}px;top:${y}px;background:${COLORES[i % 6]};--dx:${(Math.cos(ang) * d).toFixed(0)}px;--dy:${(Math.sin(ang) * d * 0.7 + 110 * fuerza).toFixed(0)}px;--rot:${Math.round(Math.random() * 900 - 450)}deg;--d:${(0.8 + Math.random() * 0.8).toFixed(2)}s`;
      fx.appendChild(e); setTimeout(() => e.remove(), 1800);
    }
  }
  function vuela(txt, x, y) { if (quieto()) return; const e = document.createElement('b'); e.className = 'vuela'; e.textContent = txt; e.style.left = x + 'px'; e.style.top = y + 'px'; $('#fx').appendChild(e); setTimeout(() => e.remove(), 1100); }
  function cuenta(el, de, a) { if (quieto() || de === a) { el.textContent = nf(a); return; } const t0 = performance.now(), paso = t => { const f = Math.min(1, (t - t0) / 550); el.textContent = nf(Math.round(de + (a - de) * (1 - Math.pow(1 - f, 3)))); if (f < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }

  /* ---------- banco y generadores de preguntas ---------- */
  let B = null, A = null;
  const linkObra = o => `${PLAT}${LANG}/obra.html?id=${o.id}`;
  const linkAutor = id => `${PLAT}${LANG}/autor.html?id=${id}`;
  const nom = o => A[o.a].n;
  const datoObra = o => (o.cc ? T.d.obra(nf(o.gd), nf(o.cc)) : T.d.obraGd(nf(o.gd)));
  const datoAutor = id => { const a = A[id], mejor = B.obras.filter(x => x.a === id).sort((x, y) => (y.gd || 0) - (x.gd || 0))[0]; return T.d.autor(esc(pais(a.p)), a.vn ? a.nac : null, esc(mejor.t)); };
  const libre = (r, P, usadas) => baraja(r, P.filter(o => !usadas.has(o.id)))[0];
  const autoresDe = (r, P, cond, usadas, marca) => unicos(baraja(r, P.filter(o => cond(A[o.a]) && !usadas.has(marca + o.a))), o => o.a).map(o => o.a);
  // El banco va ordenado de más a menos conocida: la ruta se parte en tramos, y cuanto más alto, más amplio (y difícil) el tramo.
  const deRuta = ruta => B.obras.filter(o => (!ruta ? true : ruta === 'C' || ruta === 'A' ? o.e === ruta : ruta === 'EUR' ? o.z === 'ES' || o.z === 'EUR' : o.z === ruta));
  const tramo = (P, i, n) => { const f = i / n; return f < 0.35 ? P.slice(0, Math.max(45, Math.min(110, Math.round(P.length * 0.3)))) : f < 0.7 ? P.slice(0, Math.max(70, Math.min(300, Math.round(P.length * 0.6)))) : P; };
  const cantera = nivel => B.obras.filter(o => (nivel === 1 ? o.n === 1 : nivel === 2 ? o.n <= 2 : o.n === 2 || (o.n === 3 && o.gd > 150000)));
  const TIEMPO = { quien: 15, cual: 15, donde: 15, masmenos: 12, brilla: 12, nacio: 15, decada: 15, intruso: 18, verdad: 10, cifra: 15, masautor: 15 };
  const COLOR = { quien: 'var(--letral)', cual: 'var(--c-rb)', donde: '#0090ad', masmenos: 'var(--c-cc)', brilla: '#e6007e', nacio: 'var(--ambar)', decada: 'var(--ambar)', intruso: 'var(--c-gd)', verdad: '#111', cifra: '#8cbf00', masautor: 'var(--c-wp)' };
  const OSCURO = new Set(['nacio', 'decada', 'cifra']);
  const FRECUENTES = ['US', 'GB', 'ES', 'FR', 'IE', 'CA', 'DE', 'IT', 'SE', 'AU', 'JP', 'RU', 'CL', 'CO', 'AR', 'MX'];
  const otrosAutores = (r, P, o, n = 3) => unicos(baraja(r, P.filter(x => x.a !== o.a && x.f === o.f)).concat(baraja(r, P.filter(x => x.a !== o.a)), baraja(r, B.obras.filter(x => x.a !== o.a && x.n <= 2))), x => x.a).slice(0, n);

  const GEN = {
    quien(r, P, usadas) {
      const o = libre(r, P, usadas); if (!o) return null;
      const otros = otrosAutores(r, P, o); if (otros.length < 3) return null;
      usadas.add(o.id);
      return { tipo: 'quien', texto: T.q.quien(esc(o.t)), ops: baraja(r, [{ h: esc(nom(o)), ok: 1 }, ...otros.map(x => ({ h: esc(nom(x)) }))]), dato: datoObra(o), enlace: linkObra(o), sol: nom(o) };
    },
    cual(r, P, usadas) {
      const o = libre(r, P, usadas); if (!o) return null;
      const otros = otrosAutores(r, P, o).filter(x => !usadas.has(x.id)); if (otros.length < 3) return null;
      usadas.add(o.id); otros.forEach(x => usadas.add(x.id));
      return { tipo: 'cual', texto: T.q.cual(esc(nom(o))), ops: baraja(r, [{ h: `<cite>${esc(o.t)}</cite>`, ok: 1 }, ...otros.map(x => ({ h: `<cite>${esc(x.t)}</cite>` }))]), dato: datoObra(o), enlace: linkObra(o), sol: o.t };
    },
    donde(r, P, usadas) {
      const id = autoresDe(r, P, a => a.vp, usadas, 'a')[0]; if (!id) return null;
      const a = A[id], ops = baraja(r, FRECUENTES.filter(c => c !== a.p)).slice(0, 3);
      usadas.add('a' + id);
      return { tipo: 'donde', texto: T.q.donde(esc(a.n)), ops: baraja(r, [{ h: esc(pais(a.p)), ok: 1 }, ...ops.map(c => ({ h: esc(pais(c)) }))]), dato: datoAutor(id), enlace: linkAutor(id), sol: pais(a.p) };
    },
    masmenos(r, P, usadas) {
      const m = r() < 0.62 ? 'cc' : 'gd', L = baraja(r, P.filter(o => o[m] && o.gd && !usadas.has(o.id)));
      const quiereReves = m === 'cc' && r() < 0.4;
      let par = null;
      for (let i = 0; i < L.length && !par; i++) for (let j = i + 1; j < Math.min(L.length, i + 40); j++) {
        const x = L[i], y = L[j], hi = x[m] > y[m] ? x : y, lo = hi === x ? y : x;
        if (x.a === y.a || hi[m] / lo[m] < 1.6) continue;
        const reves = lo.gd / hi.gd >= 2;
        if (quiereReves && !reves) continue;
        par = { hi, lo, reves: m === 'cc' && reves }; break;
      }
      if (!par) return null;
      const { hi, lo, reves } = par; usadas.add(hi.id); usadas.add(lo.id);
      const op = (o, ok) => ({ h: `<cite>${esc(o.t)}</cite><small>${esc(nom(o))}</small>`, ok, cifra: `${nf(o[m])} ${T.d.un[m]}` });
      return { tipo: 'masmenos', m, color: m === 'cc' ? 'var(--c-cc)' : 'var(--c-gd)', texto: T.q[m], ops: baraja(r, [op(hi, 1), op(lo, 0)]),
        dato: reves ? T.d.alreves(nf(lo.gd), nf(hi.gd)) : T.d.veces[m](nf(Math.round((10 * hi[m]) / lo[m]) / 10)), enlace: linkObra(hi), sol: hi.t };
    },
    brilla(r, P, usadas) {
      const lado = r() < 0.5 ? 'gd' : 'cc';
      const o = baraja(r, P.filter(x => x.gp != null && x.cp != null && !usadas.has(x.id) && (lado === 'gd' ? x.gp - x.cp >= 12 : x.cp - x.gp >= 12)))[0];
      if (!o) return null;
      usadas.add(o.id);
      return { tipo: 'brilla', texto: T.q.brilla(esc(o.t), esc(nom(o))), sub: T.q.brillaSub,
        ops: [{ h: `${T.q.opGd}<small>${T.q.opGdS}</small>`, ok: lado === 'gd' ? 1 : 0, cifra: `P ${nf(o.gp)}` }, { h: `${T.q.opCc}<small>${T.q.opCcS}</small>`, ok: lado === 'cc' ? 1 : 0, cifra: `P ${nf(o.cp)}` }],
        dato: T.d.brilla(nf(o.gp), nf(o.cp)), enlace: linkObra(o), sol: lado === 'gd' ? T.q.opGd : T.q.opCc };
    },
    nacio(r, P, usadas) {
      const sel = [];
      for (const id of autoresDe(r, P, a => a.vn, usadas, 'n')) { if (sel.every(s => Math.abs(A[s].nac - A[id].nac) >= 8)) sel.push(id); if (sel.length === 3) break; }
      if (sel.length < 3) return null;
      sel.forEach(id => usadas.add('n' + id));
      const min = Math.min(...sel.map(id => A[id].nac)), orden = [...sel].sort((x, y) => A[x].nac - A[y].nac);
      return { tipo: 'nacio', texto: T.q.nacio, ops: sel.map(id => ({ h: esc(A[id].n), ok: A[id].nac === min ? 1 : 0, cifra: String(A[id].nac) })), dato: T.d.anios(A[orden[orden.length - 1]].nac - A[orden[0]].nac), enlace: linkAutor(orden[0]), sol: A[orden[0]].n };
    },
    decada(r, P, usadas) {
      const id = autoresDe(r, P, a => a.vn && a.nac >= 1700, usadas, 'n')[0]; if (!id) return null;
      const a = A[id], d = Math.floor(a.nac / 10) * 10, lado = Math.floor(r() * 4);       // la buena cae en cualquier posición
      const ops = [0, 1, 2, 3].map(k => d + (k - lado) * 10).filter(x => x <= 2000);
      if (ops.length < 3) return null;
      usadas.add('n' + id);
      return { tipo: 'decada', texto: T.q.decada(esc(a.n)), ops: ops.map(x => ({ h: T.q.dec(x), ok: x === d ? 1 : 0 })), dato: datoAutor(id), enlace: linkAutor(id), sol: T.q.dec(d) };
    },
    intruso(r, P, usadas) {
      const por = new Map(); P.forEach(o => { if (!por.has(o.a)) por.set(o.a, []); por.get(o.a).push(o); });
      const autores = baraja(r, [...por.entries()].filter(([id, l]) => l.length >= 3 && !usadas.has('i' + id)));
      if (!autores.length) return null;
      const [id, l] = autores[0], suyas = baraja(r, l).slice(0, 3), fams = new Set(suyas.map(o => o.f));
      const fuera = baraja(r, P.filter(o => o.a !== id && fams.has(o.f) && !usadas.has(o.id)))[0] || baraja(r, P.filter(o => o.a !== id))[0];
      if (!fuera) return null;
      usadas.add('i' + id); usadas.add(fuera.id); suyas.forEach(o => usadas.add(o.id));
      return { tipo: 'intruso', texto: T.q.intruso(esc(A[id].n)), ops: baraja(r, [{ h: `<cite>${esc(fuera.t)}</cite>`, ok: 1 }, ...suyas.map(o => ({ h: `<cite>${esc(o.t)}</cite>` }))]), dato: T.d.de(esc(fuera.t), esc(nom(fuera))), enlace: linkObra(fuera), sol: fuera.t };
    },
    verdad(r, P, usadas) {
      const cierto = r() < 0.5, v = r(), ops = [{ h: T.q.si, ok: cierto ? 1 : 0 }, { h: T.q.no, ok: cierto ? 0 : 1 }], sol = cierto ? T.q.si : T.q.no;
      if (v < 0.4) {                                   // autoría
        const o = libre(r, P, usadas); if (!o) return null;
        const otro = otrosAutores(r, P, o, 1)[0]; if (!otro) return null;
        usadas.add(o.id);
        return { tipo: 'verdad', texto: T.q.vAutor(esc(o.t), esc(cierto ? nom(o) : nom(otro))), sub: T.q.verdadSub, ops, dato: T.d.de(esc(o.t), esc(nom(o))), enlace: linkObra(o), sol };
      }
      if (v < 0.7) {                                   // país
        const id = autoresDe(r, P, a => a.vp, usadas, 'a')[0]; if (!id) return null;
        const a = A[id], falso = elige(r, FRECUENTES.filter(c => c !== a.p));
        usadas.add('a' + id);
        return { tipo: 'verdad', texto: T.q.vPais(esc(a.n), esc(pais(cierto ? a.p : falso))), sub: T.q.verdadSub, ops, dato: datoAutor(id), enlace: linkAutor(id), sol };
      }
      const o = baraja(r, P.filter(x => x.cc >= 1000 && !usadas.has(x.id)))[0]; if (!o) return null;       // cifra
      const umbral = redondo(cierto ? o.cc / (1.8 + r() * 1.4) : o.cc * (1.8 + r() * 1.4));
      if (cierto ? o.cc / umbral < 1.4 : umbral / o.cc < 1.4) return null;
      usadas.add(o.id);
      return { tipo: 'verdad', texto: T.q.vCifra(esc(o.t), nf(umbral)), sub: T.q.verdadSub, ops, dato: datoObra(o), enlace: linkObra(o), sol };
    },
    cifra(r, P, usadas) {
      const m = r() < 0.6 ? 'cc' : 'gd', o = baraja(r, P.filter(x => x[m] >= 1000 && !usadas.has(x.id)))[0]; if (!o) return null;
      const lado = Math.floor(r() * 4), vals = [0, 1, 2, 3].map(k => redondo(o[m] * Math.pow(4, k - lado)));
      if (new Set(vals).size < 4) return null;
      usadas.add(o.id);
      return { tipo: 'cifra', texto: m === 'cc' ? T.q.cifraCc(esc(o.t)) : T.q.cifraGd(esc(o.t)), sub: esc(nom(o)), ops: vals.map((x, k) => ({ h: T.q.unos(nf(x)), ok: k === lado ? 1 : 0 })), dato: T.d.exacto[m](nf(o[m])), enlace: linkObra(o), sol: T.q.unos(nf(vals[lado])) };
    },
    masautor(r, P, usadas) {
      const m = r() < 0.6 ? 'tc' : 'tg', cand = autoresDe(r, P, a => a[m] > 0, usadas, 'm'), sel = [];
      for (const id of cand) { if (sel.every(s => Math.max(A[s][m], A[id][m]) / Math.min(A[s][m], A[id][m]) >= 1.5)) sel.push(id); if (sel.length === 3) break; }
      if (sel.length < 3) return null;
      sel.forEach(id => usadas.add('m' + id));
      const orden = [...sel].sort((x, y) => A[y][m] - A[x][m]), u = T.d.un[m === 'tc' ? 'cc' : 'gd'];
      return { tipo: 'masautor', texto: m === 'tc' ? T.q.masCc : T.q.masGd, ops: sel.map(id => ({ h: esc(A[id].n), ok: id === orden[0] ? 1 : 0, cifra: nf(A[id][m]) })), dato: T.d.suma(esc(A[orden[0]].n), nf(A[orden[0]][m]), u), enlace: linkAutor(orden[0]), sol: A[orden[0]].n };
    },
  };
  const TIPOS = Object.keys(GEN);
  const GUION_RETO = ['quien', 'masmenos', 'donde', 'verdad', 'brilla', 'cual', 'nacio', 'cifra', 'intruso', 'masautor'];
  const NIVELES_RETO = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3];
  function guion(r, n) { const out = ['quien']; let bolsa = []; while (out.length < n) { if (!bolsa.length) bolsa = baraja(r, TIPOS); const t = bolsa.pop(); if (t === out[out.length - 1] && bolsa.length) { bolsa.unshift(t); continue; } out.push(t); } return out; }
  function componer(r, asc, ruta) {
    const n = ASC[asc].n, usadas = new Set(), tipos = asc === 'reto' ? GUION_RETO : guion(r, n), R = asc === 'reto' ? null : deRuta(ruta);
    return tipos.map((tp, i) => {
      const P = R ? tramo(R, i, n) : cantera(NIVELES_RETO[i]), orden = [tp, ...baraja(r, TIPOS.filter(x => x !== tp))];
      for (const pool of R ? [P, R] : [P]) for (const t of orden) for (let k = 0; k < 3; k++) { const q = GEN[t](r, pool, usadas); if (q) return q; }
      return GEN.quien(r, B.obras, usadas);
    });
  }

  /* ---------- puntuación ---------- */
  function puntua(q, ok, t, racha) {
    if (!ok) return 0;
    return 100 + Math.round(50 * Math.max(0, 1 - t / TIEMPO[q.tipo])) + 10 * Math.min(5, racha);          // racha = aciertos seguidos antes de este
  }

  /* ---------- pantallas ---------- */
  let G = null, reloj = null;
  const app = $('#app');
  const cabecera = enPartida => `<header class="cab">
      ${DENTRO ? '<span></span>' : `<a class="marca" href="${PLAT}${LANG}/" title="${esc(T.plataforma)}"><img src="assets/logo.png" alt=""><span class="nombre">Letralia <b class="top10">TOP10</b></span></a>`}
      <div class="cab-der">${enPartida ? `<button class="mini" data-acc="inicio" title="${esc(T.salir)}" aria-label="${esc(T.salir)}">${ico('salir')}</button>` : ''}
        <button class="mini" data-acc="sonido" title="${esc(T.sonido)}" aria-label="${esc(T.sonido)}" aria-pressed="${E.sonido}">${ico(E.sonido ? 'son' : 'mudo')}</button>
        ${enPartida || DENTRO ? '' : ['es', 'en'].map(l => `<button class="mini${l === LANG ? ' act' : ''}" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>
    </header>`;
  function limpia() { cancelAnimationFrame(reloj); }
  const rutaTxt = r => T.r[r][0];

  function inicio() {
    limpia(); G = null; N = ASC[E.asc].n; ALT = ASC[E.asc].alt; document.documentElement.lang = LANG; document.title = `${T.nombre} · Letralia TOP10`;
    const colores = { colina: 'var(--c-rb)', cima: 'var(--letral)', reto: 'var(--c-cc)' }, reto = lee('ac.reto.' + hoy()), cred = lee('ac.credencial');
    app.innerHTML = `${cabecera(false)}
      <section class="heroe"><p class="ante">${T.ante}</p><h1>${T.titulo}</h1>
        <div class="heroe-fila"><div class="ana-hola">${anaFig()}<p class="bocadillo">${T.entrada.replace('? ', '?<br>')}</p></div>
          <div class="monte-caja" id="escena">${monte(0, E.asc)}</div></div></section>
      <span class="rot">${T.asc}</span>
      <div class="modos" role="group">${['colina', 'cima', 'reto'].map(m => `<button class="modo" style="--m:${colores[m]}" data-asc="${m}" aria-pressed="${E.asc === m}">
          <span class="mi">${ico(m)}</span><b>${T.a[m][0]}</b><span class="md">${T.a[m][1]}</span>${m === 'reto' && reto ? `<span class="hecho">✓ ${T.hecho(reto.a, nf(reto.p))}</span>` : ''}${m === 'cima' && cred ? `<span class="hecho">✓ ${T.tienes}</span>` : ''}</button>`).join('')}</div>
      <span class="rot" id="rot-ruta">${T.ruta}</span>
      <div class="fila-ruta"><div id="ajustes"></div><button class="gordo peq" data-acc="jugar" id="jugar">${T.jugar}</button></div>
      <p class="reglas" id="reglas"></p>
      <footer class="pie"><p>${T.pie}</p></footer>`;
    ajustes();
  }
  function ajustes() {
    N = ASC[E.asc].n; ALT = ASC[E.asc].alt; $('#escena').innerHTML = monte(0, E.asc);       // la escena enseña la ruta de la ascensión elegida
    $('#rot-ruta').hidden = E.asc === 'reto';
    $('#ajustes').innerHTML = E.asc === 'reto' ? `<p class="ruta-desc">${T.retoHoy(fechaLarga())}</p>`
      : `<div class="fichas una" role="group" aria-labelledby="rot-ruta">${RUTAS.map(r => `<button class="ficha-f" data-ruta="${r}" aria-pressed="${E.ruta === r}" title="${esc(T.r[r][1])}">${rutaTxt(r)}</button>`).join('')}</div>`;
    $('#reglas').textContent = T.reglas(ASC[E.asc].n, ASC[E.asc].com).join(' · ');
  }

  function empezar() {
    const asc = E.asc, practica = asc === 'reto' && !!lee('ac.reto.' + hoy());
    const r = asc === 'reto' ? azar('asalto-a-la-cima|' + hoy()) : azar(String(Math.random()) + Date.now());
    N = ASC[asc].n; ALT = ASC[asc].alt;
    G = { asc, ruta: asc === 'reto' ? '' : E.ruta, practica, i: 0, puntos: 0, racha: 0, aciertos: 0, res: [], com: { mitad: ASC[asc].com, mas: ASC[asc].com } };
    G.qs = componer(r, asc, G.ruta);
    pregunta();
  }

  function pregunta() {
    limpia();
    const q = G.qs[G.i], col = q.color || COLOR[q.tipo], oscuro = OSCURO.has(q.tipo) ? ' oscuro' : '';
    Object.assign(G, { t0: performance.now(), extra: 0, respondida: false, seg: null });
    const racha = G.racha >= 2 ? `<span class="chip racha${G.racha >= 4 ? ' fuego' : ''}">${ico('fuego')}${T.racha(G.racha)}</span>` : '';
    const com = (c, icono, txt) => `<button class="comodin" data-com="${c}"${G.com[c] && (c !== 'mitad' || q.ops.length > 2) ? '' : ' disabled'}>${ico(icono)}${txt}${G.com[c] > 1 ? ` ×${G.com[c]}` : ''}</button>`;
    const pista = G.i === 0 ? elige(Math.random, T.ana.empieza) : (Math.random() < 0.5 && T.ana.pista[q.tipo === 'masmenos' ? q.m : q.tipo]) || '';
    app.innerHTML = `<div class="partida">
      <div class="hud"><span class="chip">${T.preg(G.i + 1)}</span><div class="puntitos${N > 12 ? ' muchos' : ''}" aria-hidden="true">${G.qs.map((_, i) => `<i class="${i < G.res.length ? (G.res[i].ok ? 'ok' : 'mal') : i === G.i ? 'act' : ''}"></i>`).join('')}</div>${racha}<span class="chip alt">${ico('pico')}<span id="alt">${nf(metros(G.aciertos))}</span> m</span>
        <div class="puntos"><b id="pts">${nf(G.puntos)}</b><small>${T.puntos}</small></div>
        <div class="hud-bot"><button class="mini" data-acc="inicio" title="${esc(T.salir)}" aria-label="${esc(T.salir)}">${ico('salir')}</button><button class="mini" data-acc="sonido" title="${esc(T.sonido)}" aria-label="${esc(T.sonido)}" aria-pressed="${E.sonido}">${ico(E.sonido ? 'son' : 'mudo')}</button></div></div>
      <div class="monte-caja">${monte(G.aciertos, G.asc)}</div>
      <section class="carta" style="--t:${col}" aria-live="polite">
        <div class="carta-cab${oscuro}"><span class="tipo">${ico(q.tipo)}${T.tipo[q.tipo]}</span>
          <div class="aro" id="aro"><svg viewBox="0 0 40 40"><circle class="fondo" cx="20" cy="20" r="16"/><circle class="queda" id="queda" cx="20" cy="20" r="16" stroke-dasharray="100.53" stroke-dashoffset="0"/></svg><b id="seg"></b></div></div>
        <div class="carta-cuerpo">
          <h2 class="pregunta">${q.texto}</h2>${q.sub ? `<p class="sub">${q.sub}</p>` : ''}
          <div class="ops n${q.ops.length}${q.tipo === 'verdad' ? ' vf' : ''}" id="ops">${q.ops.map((o, i) => `<button class="op" data-op="${i}"><span class="letra${oscuro}">${'ABCD'[i]}</span><span class="txt">${o.h}</span></button>`).join('')}</div>
          <div class="comodines" id="comodines"><span>${T.comodines}</span>${com('mitad', 'brilla', T.mitad)}${com('mas', 'reloj', T.mas)}</div>
          <div id="veredicto"></div>
        </div></section>
      <div class="ana" id="ana"><p class="ana-dice" id="ana-dice"${pista ? '' : ' hidden'}>${esc(pista)}</p>${anaFig()}</div></div>`;
    const queda = $('#queda'), aro = $('#aro'), seg = $('#seg');
    const paso = () => {
      const total = TIEMPO[q.tipo] + G.extra, t = (performance.now() - G.t0) / 1000, resta = Math.max(0, total - t), s = Math.ceil(resta);
      queda.setAttribute('stroke-dashoffset', (100.53 * (1 - resta / total)).toFixed(2));
      if (s !== G.seg) { G.seg = s; seg.textContent = s; if (s <= 3 && s > 0) SON.tic(); aro.classList.toggle('apuro', s <= 4); if (s === 4) anaDice(T.ana.apuro, 'salta'); }
      if (resta <= 0) return responder(-1);
      reloj = requestAnimationFrame(paso);
    };
    reloj = requestAnimationFrame(paso);
  }
  function comodin(cual) {
    if (!G || G.respondida || !G.com[cual]) return;
    const q = G.qs[G.i];
    if (cual === 'mitad') {
      if (q.ops.length <= 2 || q.ops.some(o => o.fuera)) return;
      const malas = baraja(Math.random, q.ops.map((o, i) => (o.ok ? -1 : i)).filter(i => i >= 0)).slice(0, q.ops.length - 2);
      malas.forEach(i => { const b = $(`.op[data-op="${i}"]`); b.disabled = true; b.classList.add('fuera'); q.ops[i].fuera = true; });
    } else G.extra += 10;
    G.com[cual]--; SON.comodin(); anaDice(T.ana[cual], 'salta');
    const b = $(`.comodin[data-com="${cual}"]`), r = b.getBoundingClientRect(); confeti(r.left + r.width / 2, r.top, 10, 0.5);
    b.lastChild.textContent = G.com[cual] > 1 ? `${cual === 'mitad' ? T.mitad : T.mas} ×${G.com[cual]}` : cual === 'mitad' ? T.mitad : T.mas;
    if (!G.com[cual] || cual === 'mitad') b.disabled = true;
  }

  function responder(i) {
    if (!G || G.respondida) return;
    if (i >= 0 && G.qs[G.i].ops[i].fuera) return;
    G.respondida = true; limpia();
    const q = G.qs[G.i], t = (performance.now() - G.t0) / 1000, ok = i >= 0 && !!q.ops[i].ok;
    const pts = puntua(q, ok, t - G.extra, G.racha), antes = G.puntos, yaCred = G.aciertos >= CREDENCIAL;
    G.puntos += pts; G.racha = ok ? G.racha + 1 : 0; G.aciertos += ok ? 1 : 0; G.res.push({ ok, pts });
    $('#aro').classList.remove('apuro'); $('#aro').classList.add('parado'); $('#comodines').remove();
    document.querySelectorAll('.op').forEach((b, k) => {
      b.disabled = true; const o = q.ops[k];
      if (o.ok) { b.classList.add('ok'); b.querySelector('.letra').textContent = '✓'; } else if (k === i) { b.classList.add('mal'); b.querySelector('.letra').textContent = '✗'; } else b.classList.add('resto');
      if (o.cifra) b.querySelector('.txt').insertAdjacentHTML('beforeend', `<span class="cifra">${esc(o.cifra)}</span>`);
    });
    // efectos: confeti y puntos que suben si acierta; temblor y resbalón si falla
    const credAhora = G.asc === 'cima' && !yaCred && G.aciertos >= CREDENCIAL;
    if (ok) {
      const r = $(`.op[data-op="${i}"]`).getBoundingClientRect();
      confeti(r.left + r.width / 2, r.top + r.height / 2, credAhora ? 80 : G.racha >= 3 ? 40 : 24, credAhora ? 1.7 : G.racha >= 3 ? 1.25 : 1); vuela('+' + nf(pts), r.left + r.width / 2, r.top);
      (credAhora ? SON.cima : G.racha >= 3 ? SON.racha : SON.ok)(); subeA(G.aciertos);
      const p = $('#pts'); p.classList.add('sube'); cuenta(p, antes, G.puntos);
    } else { SON.mal(); $('.carta').classList.add('tiembla'); subeA(G.aciertos, true); }
    document.querySelectorAll('.puntitos i')[G.i].className = ok ? 'ok' : 'mal';
    const ultimo = G.i === N - 1;
    $('#veredicto').innerHTML = `<div class="veredicto">
        <p class="vt ${ok ? 'ok' : 'mal'}"><span>${ok ? '✓ ' + esc(T.correcto) : '✗ ' + esc(i < 0 ? T.tiempo : T.fallo)}</span>${ok ? '' : `<span class="era">${T.era(`<cite>${esc(q.sol)}</cite>`)}</span>`}<span class="pts">${ok ? '+' + nf(pts) : '0'}</span></p>
        ${credAhora ? `<p class="cred-aviso">${ico('sello')}${T.cred.ganada}</p>` : ''}
        <p class="dato">${q.dato}</p>
        <div class="sigue"><button class="gordo negro peq" data-acc="sig" id="sig">${ultimo ? T.fin : T.sig}${ico('flecha')}</button><small>${T.tecla}</small></div></div>`;
    const faltan = CREDENCIAL - G.aciertos;
    anaDice(credAhora ? T.ana.cred : !ok ? (i < 0 ? T.ana.tiempo : elige(Math.random, T.ana.mal)) : G.asc === 'cima' && faltan > 0 && faltan <= 2 ? T.ana.falta(faltan) : elige(Math.random, G.racha >= 3 ? T.ana.racha : T.ana.ok), ok ? 'gira' : 'niega');
    $('#sig').focus({ preventScroll: true });
    $('#veredicto').scrollIntoView({ block: 'nearest', behavior: quieto() ? 'auto' : 'smooth' });
  }
  function siguiente() { if (!G || !G.respondida) return; if (G.i < N - 1) { G.i++; pregunta(); arriba(); } else final(); }

  /* ---------- la credencial ---------- */
  function codigo() { return 'AC-' + (semilla(`${hoy()}|${G.puntos}|${G.aciertos}|${G.ruta}`)() % 1000000).toString().padStart(6, '0'); }
  function pintaCredencial() {
    const c = $('#cred-lienzo'); if (!c) return;
    const x = c.getContext('2d'), W = 1200, H = 760, nombre = ($('#cred-nombre').value || '').trim() || T.cred.anon, GAR = '"EB Garamond", Garamond, serif', UNB = 'Unbounded, "Arial Black", sans-serif';
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#000'; x.fillRect(34, 40, W - 60, H - 66); x.fillStyle = '#fff'; x.fillRect(26, 26, W - 60, H - 66); x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeRect(26, 26, W - 60, H - 66);
    ['#ff3b00', '#0050ff', '#00a84f', '#8b1cf0'].forEach((col, i) => { x.fillStyle = col; x.fillRect(80 + i * 58, 82, 50, 10); });
    // montaña al fondo, a la derecha
    x.lineJoin = 'round'; x.lineWidth = 5;
    x.fillStyle = '#ffe1d7'; x.beginPath(); x.moveTo(700, 640); x.lineTo(840, 470); x.lineTo(930, 560); x.lineTo(1000, 640); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(790, 640); x.lineTo(1010, 330); x.lineTo(1136, 640); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#ecdcfd'; x.beginPath(); x.moveTo(966, 392); x.lineTo(1010, 330); x.lineTo(1036, 392); x.lineTo(1018, 412); x.lineTo(1004, 392); x.lineTo(986, 416); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(1010, 330); x.lineTo(1010, 262); x.stroke(); x.fillStyle = '#d61d57'; x.beginPath(); x.moveTo(1012, 264); x.lineTo(1074, 264); x.lineTo(1058, 284); x.lineTo(1074, 304); x.lineTo(1012, 304); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(690, 640); x.lineTo(1140, 640); x.stroke();
    // textos
    x.fillStyle = '#d61d57'; x.font = `700 20px ${UNB}`; x.fillText('LETRALIA TOP10 · ' + T.nombre.toUpperCase(), 80, 150);
    x.fillStyle = '#000'; x.font = `800 62px ${UNB}`; x.fillText(T.cred.titulo, 78, 232);
    x.fillStyle = '#5f5f5f'; x.font = `italic 34px ${GAR}`; x.fillText(T.cred.otorga, 80, 318);
    x.fillStyle = '#000'; let tam = 76; x.font = `600 ${tam}px ${GAR}`; while (x.measureText(nombre).width > 660 && tam > 36) { tam -= 4; x.font = `600 ${tam}px ${GAR}`; }
    x.fillText(nombre, 80, 400); x.fillRect(80, 424, 620, 4);
    x.font = `34px ${GAR}`; const frase = T.cred.por(G.aciertos, nf(G.puntos)).split(' '); let linea = '', y = 486;
    frase.forEach(p => { if (x.measureText(linea + p).width > 640) { x.fillText(linea.trim(), 80, y); y += 44; linea = ''; } linea += p + ' '; }); x.fillText(linea.trim(), 80, y);
    x.fillStyle = '#5f5f5f'; x.font = `30px ${GAR}`; x.fillText(`${T.cred.rutaDe(rutaTxt(G.ruta))} · ${fechaLarga()}`, 80, y + 62);
    x.fillStyle = '#000'; x.font = `700 18px ${UNB}`; x.fillText(`${T.cred.num} ${codigo()}`, 80, 668);
    x.fillStyle = '#5f5f5f'; x.font = `24px ${GAR}`; x.textAlign = 'right'; x.fillText('letralia.github.io/letralia-top10', W - 74, 690); x.textAlign = 'left';
    const logo = pintaCredencial.logo; if (logo && logo.complete && logo.naturalWidth) x.drawImage(logo, W - 74 - 96, 70, 96, 96 * logo.naturalHeight / logo.naturalWidth);
  }

  function final() {
    limpia();
    const a = G.aciertos, f = a / N, ri = f < 0.3 ? 0 : f < 0.5 ? 1 : f < 0.65 ? 2 : f < 0.8 ? 3 : f < 1 ? 4 : 5, rango = T.rangos[ri], media = G.puntos / N, estrellas = media >= 130 ? 3 : media >= 85 ? 2 : media >= 40 ? 1 : 0;
    const clave = `ac.mejor.${G.asc}.${G.ruta || 'mixta'}`, previa = lee(clave) || 0, record = G.puntos > previa && !G.practica && G.puntos > 0;
    const conCred = G.asc === 'cima' && a >= CREDENCIAL;
    if (record) guarda(clave, G.puntos);
    if (G.asc === 'reto' && !G.practica) guarda('ac.reto.' + hoy(), { a, p: G.puntos });
    if (conCred) guarda('ac.credencial', { fecha: hoy(), a, p: G.puntos });
    const modoTxt = G.asc === 'reto' ? T.retoHoy(fechaLarga()).replace(/\.$/, '') : `${T.a[G.asc][0]} · ${rutaTxt(G.ruta)}`;
    app.innerHTML = `${cabecera(false)}<section class="final">
        <p class="ante">${esc(modoTxt)}</p><h1>${a === N ? `<span class="cima">${esc(rango)}</span>` : esc(rango)}</h1>
        <div class="ana-hola" id="ana">${anaFig()}<p class="bocadillo">${esc((conCred ? T.ana.cred + ' ' : '') + T.ana.fin[ri])}</p></div>
        <div class="monte-caja">${monte(0, G.asc)}</div>
        <div class="estrellas" aria-label="${estrellas}/3">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= estrellas ? 'on' : ''}">${ESTRELLA}</svg>`).join('')}</div>
        <div class="marcas"><div class="marca-c"><b>${a}/${N}</b><small>${T.aciertos}</small></div><div class="marca-c"><b>${nf(metros(a))}</b><small>${T.metros}</small></div><div class="marca-c p"><b id="pfin">0</b><small>${T.puntos}</small></div></div>
        <p class="nota${record ? ' record' : ''}">${G.practica ? T.practica : record ? T.record : previa ? T.mejor(nf(Math.max(previa, G.puntos))) : ''}</p>
        ${conCred ? `<div class="credencial"><p class="cred-aviso">${ico('sello')}${T.cred.ganada}</p>
            <canvas id="cred-lienzo" width="1200" height="760" role="img" aria-label="${esc(T.cred.titulo)}"></canvas>
            <div class="cred-form"><label for="cred-nombre">${T.cred.nombre}</label><input id="cred-nombre" type="text" maxlength="40" autocomplete="name" placeholder="${esc(T.cred.pon)}" value="${esc(lee('ac.nombre') || '')}">
              <button class="gordo peq" data-acc="bajar">${ico('baja')}${T.cred.bajar}</button></div><p class="nota">${T.cred.nota}</p></div>`
      : G.asc === 'cima' ? `<p class="nota">${T.cred.falta(CREDENCIAL - a)}</p>` : ''}
        <div class="acciones"><button class="gordo${conCred ? ' negro' : ''}" data-acc="jugar">${ico('pico')}${T.otra}</button><button class="gordo blanco peq" data-acc="compartir">${T.compartir}</button><button class="gordo blanco peq" data-acc="inicio">${T.cambiar}</button><span class="aviso-copia" id="copiado" role="status"></span></div>
        <span class="rot">${T.repaso}</span>
        <ol class="repaso">${G.qs.map((q, i) => `<li><span class="mr ${G.res[i].ok ? 'ok' : 'mal'}">${G.res[i].ok ? '✓' : '✗'}</span><span class="rq">${q.texto}<small>${esc(q.sol)}</small></span><a href="${q.enlace}" target="_blank" rel="noopener">${T.ficha}</a></li>`).join('')}</ol>
      </section>`;
    G.compartir = T.comp(modoTxt, a, nf(metros(a)), nf(G.puntos)) + (conCred ? `\n🏅 ${T.cred.titulo}` : '') + '\n' + G.res.map(x => (x.ok ? '🟩' : '🟥')).join('') + '\n' + (() => { try { return DENTRO ? window.top.location.href.split('?')[0] : location.origin + location.pathname; } catch (e) { return location.origin + location.pathname; } })();
    G.terminada = true; arriba();
    if (conCred) {
      const img = new Image(); img.onload = pintaCredencial; img.src = 'assets/logo.png'; pintaCredencial.logo = img;
      pintaCredencial(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(pintaCredencial);
      $('#cred-nombre').addEventListener('input', e => { guarda('ac.nombre', e.target.value); pintaCredencial(); });
    }
    // la ascensión se repite en la pantalla final: el escalador sube de golpe hasta donde llegó
    const ritmo = N > 12 ? 80 : 140, partida = G;
    setTimeout(() => { if (G !== partida) return; for (let k = 1; k <= a; k++) setTimeout(() => { if (G === partida) subeA(k); }, ritmo * k); cuenta($('#pfin'), 0, G.puntos); }, 350);
    setTimeout(() => { if (G !== partida) return; const fig = $('#ana .ana-fig'); if (fig) fig.classList.add(ri >= 2 ? 'gira' : 'niega'); if (a === N || conCred) { SON.cima(); const r = $('.monte .bandera').getBoundingClientRect(); confeti(r.left + r.width / 2, r.top, 90, 1.8); } else SON.fin(); }, 350 + ritmo * a);
  }

  /* ---------- eventos ---------- */
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.lang) { LANG = b.dataset.lang; T = TX[LANG]; guarda('ac.lang', LANG); SON.clic(); return inicio(); }
    if (b.dataset.asc) { E.asc = b.dataset.asc; guarda('ac.asc', E.asc); SON.clic(); document.querySelectorAll('.modo').forEach(m => m.setAttribute('aria-pressed', m.dataset.asc === E.asc)); return ajustes(); }
    if ('ruta' in b.dataset) { E.ruta = b.dataset.ruta; guarda('ac.ruta', E.ruta); SON.clic(); return ajustes(); }
    if (b.dataset.op) return responder(+b.dataset.op);
    if (b.dataset.com) return comodin(b.dataset.com);
    const acc = b.dataset.acc;
    if (acc === 'sonido') { E.sonido = !E.sonido; guarda('ac.sonido', E.sonido); b.setAttribute('aria-pressed', E.sonido); b.innerHTML = ico(E.sonido ? 'son' : 'mudo'); return SON.clic(); }
    if (acc === 'jugar') { SON.clic(); return empezar(); }
    if (acc === 'sig') return siguiente();
    if (acc === 'inicio') { SON.clic(); return inicio(); }
    if (acc === 'bajar') { const c = $('#cred-lienzo'); c.toBlob(bl => { const u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = 'credencial_letralia.png'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }, 'image/png'); return SON.comodin(); }
    if (acc === 'compartir') { const txt = G.compartir; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { $('#copiado').textContent = T.copiado; }).catch(() => { window.prompt(T.compartir, txt); }); }
  });
  document.addEventListener('keydown', e => {
    if (!G || G.terminada || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!G.respondida) { const i = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase()); if (i >= 0 && i < G.qs[G.i].ops.length) { e.preventDefault(); responder(i); } } else if (e.key === 'Enter' && $('#sig')) { e.preventDefault(); siguiente(); }
  });

  // para probar desde la consola: generadores, y saltar al final de una Gran cima con los aciertos que se pidan
  if (Q.has('debug')) window.AC_DEBUG = { componer, azar, RUTAS, TIPOS, final: (asc, aciertos) => { E.asc = asc; empezar(); G.res = G.qs.map((_, i) => ({ ok: i < aciertos, pts: i < aciertos ? 140 : 0 })); G.aciertos = aciertos; G.puntos = 140 * aciertos; G.respondida = true; G.i = N - 1; final(); } };
  // ¿está la plataforma al lado? Entonces los enlaces a las fichas son relativos y no salen de la web
  const junto = fetch('../datos/resumen.json', { method: 'HEAD' }).then(r => { if (r.ok) PLAT = '../'; }).catch(() => {});
  Promise.all([fetch('datos/banco.json').then(r => r.json()), junto]).then(([b]) => { B = b; A = b.autores; inicio(); }).catch(() => { app.innerHTML = '<p class="cargando">No se han podido cargar los datos del juego.</p>'; });
})();
