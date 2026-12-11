/* Letralia TOP10 · web estática sin dependencias. Lee los CSV de ../datos/ y no calcula indicadores:
   solo filtra, ordena y pinta. Los textos salen de datos/diccionario.csv (español e inglés). */
(() => {
  'use strict';
  const LANG = document.documentElement.lang === 'en' ? 'en' : 'es';
  const PAGE = document.documentElement.dataset.page || 'index';
  const LOC = LANG === 'en' ? 'en-GB' : 'es-ES';
  const Q = new URLSearchParams(location.search);
  const KIS = ['gd', 'cc', 'rb', 'wp'];
  const RAW = { gd: 'gd_valoraciones', cc: 'cc_prestamos', rb: 'rb_centros', wp: 'wp_vistas' };
  const PERIODOS = ['global', '2001-2008', '2009-2016', '2017-2025'];
  const POR_PAGINA = 100;
  const PC = LANG === 'en' ? '%' : ' %';   // espacio que no se parte: «55,6 %» nunca queda partido
  const TEXTO = new Set(('obra_id titulo autor_id autor autores_ids periodo corte editorial_id editorial editoriales_ids thema_n2 familia ' +
    'lengua lengua_original premio genero_obra pais zona epoca gd_url wikipedia_url wikidata_qid openlibrary_work persona_id nombre genero ' +
    'familia_principal wp_articulo_url viaf_url wikidata_url web isbn13 formato entidad_tipo entidad_id medida tipo id contexto clave es en ' +
    'plataforma mide_es mide_en calculo_es calculo_en obras autores editoriales ki gd_tramos cc_tramos rb_tramos wp_tramos').split(' '));

  // ------------------------------------------------------------------ utilidades
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const natural = s => { const i = s.indexOf(','); return i < 0 ? s : (s.slice(i + 1).trim() + ' ' + s.slice(0, i).trim()).trim(); };
  let T = {}, DIC = [];
  const t = (k, vars) => {
    let s = (T[k] && (T[k][LANG] || T[k].es)) || k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
    return s;
  };
  const tx = (k, alt) => (T[k] ? t(k) : alt);
  const nf = d => new Intl.NumberFormat(LOC, { useGrouping: 'always', minimumFractionDigits: d, maximumFractionDigits: d });
  const NFS = [nf(0), nf(1), nf(2)];
  const NFC = new Intl.NumberFormat(LOC, { notation: 'compact', maximumFractionDigits: 1 });
  const vacio = v => v == null || v === '' || Number.isNaN(v);
  const NC = () => `<i class="nc">${t('nc')}</i>`;
  // Obra sin artículo de Wikipedia enlazado: un guion discreto (con ayuda al pasar el ratón) en lugar de «no consta» en cada fila
  const NWPO = () => `<span class="nc-o" tabindex="0" data-ayuda="${esc(t('ay.sin.wp'))}">—</span>`;
  const NWP = () => `<span class="nc-wp" tabindex="0" data-ayuda="${esc(t('ay.sne'))}">${t('nc.wp')}</span>`;   // Wikipedia de autores y editoriales: sin obras enlazadas a un artículo
  const f = (v, d = 0) => (vacio(v) ? NC() : NFS[d].format(v));
  const filnc = v => (vacio(v) ? NC() : NFS[v >= 100 ? 0 : v >= 10 ? 1 : 2].format(v));
  let regiones = null;
  try { regiones = new Intl.DisplayNames([LOC], { type: 'region' }); } catch (e) { /* sin nombres de país */ }
  const pais = c => { if (!c) return ''; try { return (regiones && regiones.of(c)) || c; } catch (e) { return c; } };
  const lengua = cods => String(cods || '').split('|').filter(Boolean).map(c => tx('leng.' + c, c)).join(', ');
  // Identidad de color por plataforma (estilos.css: --c-gd, --c-cc, --c-rb, --c-wp, --c-dl). Las casillas de transversalidad
  // llevan la inicial y el color de su plataforma; llena = la obra está en el top 10 % de su tema y periodo en ella.
  const PLAT = { gd: 'GD', cc: 'CCBIP', rb: 'REBIUN', wp: 'Wikipedia', dl: 'DILVE', ol: 'Open Library' };
  const INICIAL = { gd: 'G', cc: 'C', rb: 'R', wp: 'W' };
  const casillas = o => {
    const en = KIS.filter(k => o[k + '_top10']).map(k => PLAT[k]);
    return `<span class="casillas" role="img" aria-label="${esc(en.length ? t('cs.aria', { l: en.join(', ') }) : t('cs.ninguna'))}">${
      KIS.map(k => `<i class="cs p-${k}${o[k + '_top10'] ? ' on' : ''}" title="${PLAT[k]}: ${esc(t(o[k + '_top10'] ? 'cs.si' : 'cs.no'))}">${INICIAL[k]}</i>`).join('')}</span>`;
  };
  // Notas al pie de una tabla: un solo párrafo, con una etiqueta inicial (y, si se pide, el aviso de investigación experimental).
  const notasP = (partes, extra = '') => `<p><span class="notas-et">${t('notas.et')}</span>${partes.filter(Boolean).join(' ')}${extra}</p>`;
  const leyendaCasillas = () => `<span class="leyenda">${KIS.map(k => `<span><i class="cs p-${k} on" aria-hidden="true">${INICIAL[k]}</i>${PLAT[k]}</span>`).join('')}<span class="gris">${t('cs.leyenda')}</span></span>`;
  const PLAT_DE = { GD: 'gd', Goodreads: 'gd', CCBIP: 'cc', REBIUN: 'rb', Wikipedia: 'wp', DILVE: 'dl', 'Open Library': 'ol' };
  const volver = () => {
    let u = null;
    try { u = sessionStorage.getItem('top10.ranking'); } catch (e) { /* sin almacenamiento de sesión */ }
    return u ? `<p class="volver"><a href="${esc(u)}">${t('pf.volver')}</a></p>` : '';
  };
  const unicas = rows => { const vistos = new Set(); return rows.filter(o => (vistos.has(o.grupo) ? false : (vistos.add(o.grupo), true))); };
  const enlace = (pag, id, txt, cond = true) => (cond && id ? `<a href="${pag}.html?id=${encodeURIComponent(id)}">${esc(txt)}</a>` : esc(txt));

  function parseCSV(s) {
    const rows = []; let row = []; let i = 0; const n = s.length;
    while (i < n) {
      let v;
      if (s.charCodeAt(i) === 34) {
        let j = i + 1, out = '';
        for (;;) {
          const k = s.indexOf('"', j);
          if (k < 0) { out += s.slice(j); j = n; break; }
          if (s.charCodeAt(k + 1) === 34) { out += s.slice(j, k + 1); j = k + 2; } else { out += s.slice(j, k); j = k + 1; break; }
        }
        v = out; i = j;
      } else {
        let j = i;
        for (; j < n; j++) { const c = s.charCodeAt(j); if (c === 44 || c === 10) break; }
        v = s.slice(i, j); i = j;
      }
      if (v.charCodeAt(v.length - 1) === 13) v = v.slice(0, -1);
      row.push(v);
      const c = s.charCodeAt(i);
      if (c === 44) { i++; if (i === n) row.push(''); } else { if (c === 10) i++; rows.push(row); row = []; }
    }
    if (row.length) rows.push(row);
    return rows;
  }
  const cache = {};
  function datos(nombre) {
    if (!cache[nombre]) {
      cache[nombre] = fetch('../datos/' + nombre).then(r => { if (!r.ok) throw new Error(nombre); return r.text(); }).then(txt => {
        const rows = parseCSV(txt), head = rows[0], esNum = head.map(h => !TEXTO.has(h)), out = new Array(rows.length - 1);
        for (let i = 1; i < rows.length; i++) {
          const o = {}, row = rows[i];
          for (let j = 0; j < head.length; j++) { const v = row[j]; o[head[j]] = esNum[j] ? (v === '' || v === undefined ? null : +v) : (v || ''); }
          out[i - 1] = o;
        }
        return out;
      });
    }
    return cache[nombre];
  }
  const resumen = () => (cache.resumen = cache.resumen || fetch('../datos/resumen.json').then(r => r.json()));

  // ------------------------------------------------------------------ marco común
  const NAV = ['rankings', 'visualizacion', 'indicadores', 'descargas', 'acerca'];
  // Banderas pequeñas para el selector de idioma (España y Reino Unido), en SVG para que se vean también en Windows
  const BANDERA = {
    es: '<svg class="bandera" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/></svg>',
    en: '<svg class="bandera" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="bd-u"><path d="M0,0 v30 h60 v-30 z"/></clipPath><clipPath id="bd-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath>'
      + '<g clip-path="url(#bd-u)"><path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#bd-t)" stroke="#c8102e" stroke-width="4"/>'
      + '<path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#c8102e" stroke-width="6"/></g></svg>',
  };
  function marco() {
    const otra = LANG === 'es' ? 'en' : 'es';
    const urlOtra = `../${otra}/${PAGE}.html${location.search}`;
    const act = p => (p === PAGE || (p === 'rankings' && ['obra', 'autor', 'editorial'].includes(PAGE)) ? ' class="activo"' : '');
    document.documentElement.lang = LANG;
    document.body.innerHTML = `
      <header class="cab">
        <a class="marca" href="index.html"><img src="../assets/logo.png" alt=""><span>Letralia <b class="top10">TOP10</b></span></a>
        <nav>${NAV.map(p => `<a href="${p}.html"${act(p)}>${t('nav.' + p)}</a>`).join('')}</nav>
        <a class="jugar-cab${PAGE === 'juego' ? ' activo' : ''}" href="juego.html" aria-label="${esc(t('juego.ayuda'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 7.5h9.6c2.6 0 4.6 1.9 5 4.4l.7 4.3c.3 1.7-1 3.3-2.7 3.3-1 0-1.9-.5-2.4-1.3l-1.1-1.7H7.7l-1.1 1.7c-.5.8-1.4 1.3-2.4 1.3-1.7 0-3-1.6-2.7-3.3l.7-4.3c.4-2.5 2.4-4.4 5-4.4z"/><path d="M8.2 10.4v3.6M6.4 12.2H10"/><circle cx="15.4" cy="11.2" r="0.85"/><circle cx="17.7" cy="13.3" r="0.85"/></svg><span class="top10" aria-hidden="true">The Game!</span></a>
        <div class="idioma">${['es', 'en'].map(l => (l === LANG ? `<b class="lg">${BANDERA[l]}${l.toUpperCase()}</b>` : `<a class="lg" href="${esc(urlOtra)}" lang="${l}" hreflang="${l}" title="${l === 'es' ? 'Español' : 'English'}">${BANDERA[l]}${l.toUpperCase()}</a>`)).join('')}</div>
      </header>
      <main id="main"><p class="cargando">${t('cargando')}</p></main>
      <footer class="pie"><span id="pie-datos"></span><span>${t('pie.licencia')}</span></footer>`;
    resumen().then(r => { $('#pie-datos').textContent = t('pie.prototipo', { fecha: new Date(r.fecha_datos + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }) }); }).catch(() => {});
    // El buscador solo está en la portada, en el centro de la página (la cabecera ya no lo lleva).
  }
  const pon = html => { $('#main').innerHTML = html; };
  const titulo = s => { document.title = s ? `${s} · Letralia TOP10` : 'Letralia TOP10'; };

  function buscador(inp, res) {
    let idx = null, carga = null;
    const prepara = () => (carga = carga || datos('buscador.csv').then(rows => {
      idx = rows.map(r => ({ r, k: norm(r.tipo === 'autor' ? natural(r.nombre) + ' ' + r.nombre : r.nombre) }));
    }));
    inp.addEventListener('focus', prepara);
    inp.addEventListener('input', async () => {
      const q = norm(inp.value.trim());
      if (q.length < 2) { res.hidden = true; return; }
      await prepara();
      if (norm(inp.value.trim()) !== q) return;
      const out = [];
      for (const e of idx) { const p = e.k.indexOf(q); if (p >= 0) out.push([(p === 0 ? 0 : e.k.includes(' ' + q) ? 1 : 2) + (e.r.tipo === 'obra' ? 0.5 : 0), e.r]); }
      out.sort((a, b) => a[0] - b[0]);
      res.innerHTML = out.length ? out.slice(0, 12).map(([, r]) => {
        const nombre = r.tipo === 'autor' ? natural(r.nombre) : r.nombre;
        const ctx = r.tipo === 'autor' ? pais(r.contexto) : r.tipo === 'obra' ? r.contexto.split(' · ').map((x, i) => (i === 0 ? natural(x) : x)).filter(Boolean).join(' · ') : r.contexto;
        return `<a href="${r.tipo}.html?id=${encodeURIComponent(r.id)}">${esc(nombre)}<span class="sub">${t('tipo.' + r.tipo)}${ctx ? ' · ' + esc(ctx) : ''}</span></a>`;
      }).join('') : `<div class="vacio">${t('sin_resultados')}</div>`;
      res.hidden = false;
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') { res.hidden = true; inp.blur(); } });
    document.addEventListener('click', e => { if (!res.parentElement.contains(e.target)) res.hidden = true; });
  }

  // ------------------------------------------------------------------ gráfica de barras
  function barras(pares, compacto, clase = '') {
    if (!pares.length) return '';
    const W = 720, H = 170, ml = 6, mr = 6, mt = 20, mb = 24, max = Math.max(...pares.map(p => p[1]), 1);
    const bw = (W - ml - mr) / pares.length, cada = pares.length > 16 ? Math.ceil(pares.length / 9) : 1;
    const fm = v => (compacto ? NFC.format(v) : NFS[0].format(v));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img"${clase ? ` class="${clase}"` : ''}><line x1="${ml}" x2="${W - mr}" y1="${H - mb}" y2="${H - mb}" stroke="#000" stroke-width="1"/>`;
    pares.forEach(([lab, v], i) => {
      const h = (v / max) * (H - mt - mb), x = ml + i * bw + bw * 0.14, w = bw * 0.72, y = H - mb - h, cx = x + w / 2;
      s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(h, v > 0 ? 1 : 0).toFixed(1)}" fill="#000"><title>${esc(lab)}: ${NFS[0].format(v)}</title></rect>`;
      if (i % cada === 0) s += `<text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(lab)}</text>`;
      if (pares.length <= 16 && v > 0) s += `<text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle">${fm(v)}</text>`;
    });
    if (pares.length > 16) s += `<text x="${ml}" y="12">${LANG === 'en' ? 'max.' : 'máx.'} ${fm(max)}</text>`;
    return `<div class="grafica">${s}</svg></div>`;
  }
  const porAnio = (rows, campo = 'anio') => {
    const m = new Map(); rows.forEach(r => m.set(r[campo], (m.get(r[campo]) || 0) + 1));
    if (!m.size) return [];
    const a = Math.min(...m.keys()), b = Math.max(...m.keys()), out = [];
    for (let y = a; y <= b; y++) out.push([String(y), m.get(y) || 0]);
    return out;
  };

  // ------------------------------------------------------------------ portada
  async function inicio() {
    titulo('');
    const r = await resumen();
    const lista = (items, fn) => `<ol>${items.map(i => `<li>${fn(i)}</li>`).join('')}</ol>`;
    // Barrita proporcional al primero de la lista (autores y editoriales)
    const barra = (n, max) => `<span class="ib" aria-hidden="true"><i style="width:${(100 * n / Math.max(max, 1)).toFixed(1)}%"></i></span>`;
    const maxA = Math.max(...r.top_autores.map(a => a.n_obras_incluidas)), maxE = Math.max(...r.top_editoriales.map(e => e.n_obras_incluidas));
    const cifraIni = (tipo, n, sub) => `<a href="rankings.html?tipo=${tipo}"><b>${f(n)}</b><span class="et">${t(tipo)}</span>${sub ? `<span class="sub">${sub}</span>` : ''}<span class="ver">${ICO_ENT[tipo]}${t('inicio.rank.' + tipo)}</span></a>`;
    pon(`
      <div class="pl-raya" aria-hidden="true">${KIS.map(k => `<i class="p-${k}"></i>`).join('')}</div>
      <h1 class="lema">${t('lema')}</h1>
      <div class="busca busca-portada"><input type="search" id="q2" placeholder="${esc(t('inicio.buscar'))}" aria-label="${esc(t('inicio.buscar'))}" autocomplete="off"><div class="qres" id="qres2" hidden></div></div>
      <p class="entrada">${t('inicio.entrada')}</p>
      <div class="cifras-inicio">${cifraIni('obras', r.obras, t('inicio.de_corpus', { n: f(r.corpus.obras) }))}${cifraIni('autores', r.autores, r.corpus.autores && t('inicio.de_corpus.autores', { n: f(r.corpus.autores) }))}${cifraIni('editoriales', r.editoriales, r.corpus.editoriales && t('inicio.de_corpus.editoriales', { n: f(r.corpus.editoriales) }))}</div>
      <div class="tres">
        <section><h3>${t('inicio.top.obras')}</h3>${lista(r.top_obras, o => `<span>${enlace('obra', o.obra_id, o.titulo)}<span class="sub">${esc(natural(o.autor))} · ${o.anio}</span></span>`)}
          <a class="mas" href="rankings.html?tipo=obras">${ICO_ENT.obras}${t('inicio.ver')}</a></section>
        <section><h3>${t('inicio.top.autores')}</h3>${lista(r.top_autores, a => `<span>${enlace('autor', a.persona_id, natural(a.nombre))}<span class="sub">${t('inicio.obras_top', { n: f(a.n_obras_incluidas) })}</span></span>${barra(a.n_obras_incluidas, maxA)}`)}
          <a class="mas" href="rankings.html?tipo=autores">${ICO_ENT.autores}${t('inicio.ver')}</a></section>
        <section><h3>${t('inicio.top.editoriales')}</h3>${lista(r.top_editoriales, e => `<span>${enlace('editorial', e.editorial_id, e.nombre)}<span class="sub">${t('inicio.obras_top', { n: f(e.n_obras_incluidas) })}</span></span>${barra(e.n_obras_incluidas, maxE)}`)}
          <a class="mas" href="rankings.html?tipo=editoriales">${ICO_ENT.editoriales}${t('inicio.ver')}</a></section>
      </div>`);
    buscador($('#q2'), $('#qres2'));
  }

  // ------------------------------------------------------------------ ayudas emergentes
  // Cualquier elemento con data-ayuda muestra un recuadro breve al pasar el ratón o al llegar con el teclado.
  (() => {
    let tip = null, dueno = null;
    const quita = () => { if (tip) tip.hidden = true; if (dueno) dueno.removeAttribute('aria-describedby'); dueno = null; };
    const pon_ = el => {
      if (!tip) { tip = document.createElement('div'); tip.id = 'ayuda-tip'; tip.className = 'ayuda-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip); }
      dueno = el; tip.textContent = el.dataset.ayuda; tip.hidden = false; el.setAttribute('aria-describedby', 'ayuda-tip');
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = 8;
      let x = r.left + r.width / 2 - w / 2; x = Math.max(m, Math.min(x, document.documentElement.clientWidth - w - m));
      let y = r.bottom + 8; if (y + h > innerHeight - m) y = r.top - h - 8;
      tip.style.left = (x + scrollX) + 'px'; tip.style.top = (y + scrollY) + 'px';
    };
    document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-ayuda]'); if (el && el !== dueno) pon_(el); else if (!el && dueno) quita(); });
    document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-ayuda]'); if (el) pon_(el); });
    document.addEventListener('focusout', quita);
    document.addEventListener('click', quita);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') quita(); });
    addEventListener('scroll', quita, { passive: true });
  })();

  // ------------------------------------------------------------------ rankings
  // Iconos de línea de las pestañas: persona (autores), pila de libros (editoriales), libro abierto (obras)
  const icoEnt = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO_ENT = {
    autores: icoEnt('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-4.1 3.4-6.8 7.5-6.8s7.5 2.7 7.5 6.8"/>'),
    editoriales: icoEnt('<rect x="3.5" y="15" width="17" height="4.5" rx="0.6"/><rect x="5.5" y="10" width="13" height="5" rx="0.6"/><rect x="4.5" y="4.5" width="15" height="5.5" rx="0.6"/>'),
    obras: icoEnt('<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"/>'),
  };
  async function rankings() {
    const st = {
      tipo: ['obras', 'autores', 'editoriales'].includes(Q.get('tipo')) ? Q.get('tipo') : 'obras',
      per: PERIODOS.includes(Q.get('per')) ? Q.get('per') : 'global', ord: Q.get('ord') || '', ver: Q.get('ver') || '',
      pl: Q.get('pl') || 'ki', pag: Math.max(1, +Q.get('pag') || 1), nom: Q.get('nom') || '', f: {},
    };
    ['fam', 'len', 'gen', 'zona', 'pais', 'epoca', 'tam'].forEach(k => { if (Q.get(k)) st.f[k] = Q.get(k); });
    const esObra = () => st.tipo === 'obras';
    // Vistas por plataforma: tres indicadores de cada una (campo del CSV, etiqueta, decimales). 'ki' = indicadores clave.
    const PLATS = ['ki', 'gd', 'cc', 'rb', 'wp', 'dl', 'ol'];
    const COLS = {
      obras: {
        gd: [['gd_valoraciones', 'c.valoraciones', 0], ['gd_resenas', 'c.resenas', 0], ['gd_media', 'c.media', 2]],
        cc: [['cc_prestamos', 'c.prestamos', 0], ['cc_ejemplares', 'c.ejemplares', 0], ['cc_bibliotecas', 'c.bibliotecas', 0]],
        rb: [['rb_centros', 'c.centros', 0], ['rb_ediciones', 'c.ed_rebiun', 0], ['rb_ilnc', 'c.ilnc', 'ilnc']],
        wp: [['wp_vistas', 'c.vistas', 0], ['wp_vistas_12m', 'c.vistas12', 0], ['wp_idiomas', 'c.idiomas', 0]],
        dl: [['dl_ediciones', 'c.ediciones', 0], ['dl_editoriales', 'c.editoriales', 0], ['dl_anios', 'c.anios', 0]],
        ol: [['ol_ediciones', 'c.ed_ol', 0], ['ol_revisiones', 'c.revisiones', 0], ['ol_ia_ediciones', 'c.ed_ia', 0]],
      },
      agentes: {
        gd: [['gd_valoraciones', 'c.valoraciones', 0], ['gd_resenas', 'c.resenas', 0], ['gd_media', 'c.media', 2]],
        cc: [['cc_prestamos', 'c.prestamos', 0], ['cc_ejemplares', 'c.ejemplares', 0], ['cc_bibliotecas', 'c.bibliotecas', 0]],
        rb: [['rb_centros', 'c.centros', 0], ['rb_n_obras', 'c.obras_rebiun', 0], ['rb_pct_obras', 'c.pct_rebiun', 1]],
        wp: [['wp_vistas', 'c.vistas', 0], ['wp_vistas_12m', 'c.vistas12', 0], ['wp_n_obras_articulo', 'c.obras_wp', 0]],
        dl: [['n_obras', 'c.obras', 0], ['n_isbn', 'c.ediciones', 0], ['pct_traducidas', 'c.pct_trad', 1]],
        ol: [['ol_n_obras', 'c.obras_ol', 0], ['ol_revisiones', 'c.revisiones', 0], ['ol_n_ia', 'c.obras_ia', 0]],
      },
    };
    const cols = () => (st.pl === 'ki' ? null : COLS[esObra() ? 'obras' : 'agentes'][st.pl]);
    const fcol = (v, d) => (d === 'ilnc' ? filnc(v) : f(v, d));
    const ORDENES = () => (cols() ? cols().map(c => c[0]) : esObra() ? ['transv', ...KIS, 'dl'] : ['incl', 'pctincl', ...KIS]);
    const VISTAS_KI = () => (esObra() ? ['valor', 'pct'] : ['valor', 'h', 'pp']);
    const VISTAS = () => (cols() ? ['-'] : VISTAS_KI());   // datos brutos por defecto; el ILNC queda en el perfil
    const ajusta = () => { if (!PLATS.includes(st.pl)) st.pl = 'ki'; if (!ORDENES().includes(st.ord)) st.ord = ORDENES()[0]; if (!VISTAS().includes(st.ver)) st.ver = VISTAS()[0]; };
    const medida = k => (esObra() ? (st.ver === 'ilnc' ? k + '_ilnc' : st.ver === 'pct' ? k + '_pct' : RAW[k]) : (st.ver === 'valor' ? RAW[k] : st.ver === 'h' ? k + '_h' : k + '_pp10'));
    const fmed = v => (esObra() ? (st.ver === 'ilnc' ? filnc(v) : st.ver === 'pct' ? f(v, 1) : f(v)) : (st.ver === 'pp' ? f(v, 1) : f(v)));
    const FAMS = DIC.filter(d => d.tipo === 'familia').map(d => [d.clave.slice(4), t(d.clave)]).sort((a, b) => a[1].localeCompare(b[1], LOC));
    const ZONAS = ['EUR', 'LAT', 'NAM', 'ASI', 'AFR', 'OCE'].map(z => [z, t('zona.' + z)]).concat([['nc', t('gen.nc')]]);
    const EPOCAS = ['clasico', 'moderno', 'contemporaneo', 'actual'].map(e => [e, t('epoca.' + e)]).concat([['nc', t('gen.nc')]]);
    let DATA = [];

    function filtros() {
      if (esObra()) {
        return [
          ['fam', t('f.familia'), FAMS, (o, v) => o.familia === v],
          ['len', t('f.lengua'), ['spa', 'cat', 'glg', 'baq'].map(c => [c, t('leng.' + c)]).concat([['otras', t('leng.otras')]]),
            (o, v) => { const l = o.lengua.split('|'); return v === 'otras' ? !l.some(c => ['spa', 'cat', 'glg', 'baq'].includes(c)) : l.includes(v); }],
          ['gen', t('f.genero_autor'), [['mujeres', t('gen.mujeres')], ['hombres', t('gen.hombres')], ['mixta', t('gen.mixta')], ['nc', t('gen.nc')]], (o, v) => o.genero_obra === (v === 'nc' ? '' : v)],
          ['zona', t('f.zona'), ZONAS, (o, v) => o.zona === (v === 'nc' ? '' : v)],
          ['epoca', t('f.epoca'), EPOCAS, (o, v) => o.epoca === (v === 'nc' ? '' : v)],
        ];
      }
      if (st.tipo === 'autores') {
        const paises = [...new Set(DATA.map(a => a.pais).filter(Boolean))].map(c => [c, pais(c)]).sort((a, b) => a[1].localeCompare(b[1], LOC));
        return [
          ['gen', t('f.genero'), [['F', t('gen.F')], ['M', t('gen.M')], ['nc', t('gen.nc')]], (a, v) => a.genero === (v === 'nc' ? '' : v)],
          ['zona', t('f.zona'), ZONAS, (a, v) => a.zona === (v === 'nc' ? '' : v)],
          ['pais', t('f.pais'), paises, (a, v) => a.pais === v],
          ['epoca', t('f.epoca'), EPOCAS, (a, v) => a.epoca === (v === 'nc' ? '' : v)],
          ['fam', t('f.familia'), FAMS, (a, v) => a.familia_principal === v],
        ];
      }
      return [
        ['fam', t('f.familia'), FAMS, (e, v) => e.familia_principal === v],
        ['tam', t('f.tamano'), [1, 2, 3, 4].map(i => [String(i), t('tam.' + i)]), (e, v) => (e.n_obras < 50 ? '1' : e.n_obras < 200 ? '2' : e.n_obras < 1000 ? '3' : '4') === v],
      ];
    }

    function url() {
      const p = new URLSearchParams();
      p.set('tipo', st.tipo);
      if (st.per !== 'global') p.set('per', st.per);
      if (st.pl !== 'ki') p.set('pl', st.pl);
      if (st.ord !== ORDENES()[0]) p.set('ord', st.ord);
      if (st.ver !== VISTAS()[0]) p.set('ver', st.ver);
      Object.entries(st.f).forEach(([k, v]) => p.set(k, v));
      if (st.nom) p.set('nom', st.nom);
      if (st.pag > 1) p.set('pag', st.pag);
      history.replaceState(null, '', 'rankings.html?' + p.toString());
      try { sessionStorage.setItem('top10.ranking', 'rankings.html?' + p.toString()); } catch (e) { /* sin almacenamiento */ }
      const a = $('.idioma a'); if (a) a.href = `../${LANG === 'es' ? 'en' : 'es'}/rankings.html?${p.toString()}`;
    }

    function seleccion() {
      const defs = filtros(), q = norm(st.nom);
      let rows = esObra() ? (st.per === 'global' ? DATA : DATA.filter(o => o.corte === st.per)) : DATA.filter(a => a.periodo === st.per);
      for (const [k, , , fn] of defs) if (st.f[k]) rows = rows.filter(r => fn(r, st.f[k]));
      if (q) rows = rows.filter(r => (esObra() ? norm(r.titulo + ' ' + natural(r.autor)) : norm(natural(r.nombre) + ' ' + r.nombre)).includes(q));
      const desc = c => (a, b) => (vacio(b[c]) ? -Infinity : b[c]) - (vacio(a[c]) ? -Infinity : a[c]);
      let cmp;
      if (cols()) { const c = st.ord; cmp = (a, b) => desc(c)(a, b) || (esObra() ? desc('pct_medio')(a, b) : b.n_obras_incluidas - a.n_obras_incluidas); }
      else if (st.ord === 'transv') cmp = (a, b) => b.transversalidad - a.transversalidad || desc('pct_medio')(a, b);
      else if (st.ord === 'dl') cmp = (a, b) => desc('dl_ediciones')(a, b) || desc('pct_medio')(a, b);
      else if (st.ord === 'incl') cmp = (a, b) => b.n_obras_incluidas - a.n_obras_incluidas || desc('pct_incluidas')(a, b);
      else if (st.ord === 'pctincl') cmp = (a, b) => desc('pct_incluidas')(a, b) || b.n_obras_incluidas - a.n_obras_incluidas;
      else { const c = medida(st.ord); cmp = (a, b) => desc(c)(a, b) || (esObra() ? desc('pct_medio')(a, b) : b.n_obras_incluidas - a.n_obras_incluidas); }
      rows = rows.slice().sort(cmp);
      if (!esObra()) return rows;
      rows = unicas(rows);                      // una fila por obra: la variante mejor situada de cada grupo
      // Regla 2 del atlas, solo con valores brutos de GD: mismo autor y recuento que difiere menos de un 1 % es la
      // misma obra en GD (otra lengua u otra edición). Solo con 1.000 valoraciones o más, para no unir por azar.
      if (st.pl === 'gd' || (st.pl === 'ki' && st.ver === 'valor' && st.ord === 'gd')) {
        // También si coincide el título y el recuento aunque el autor esté escrito de otro modo en DILVE.
        const vistos = new Map(), out = [], esp = o => o.lengua.split('|').includes('spa');
        const clave = s => norm(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
        for (const o of rows) {
          const v = o.gd_valoraciones;
          if (vacio(v) || v < 1000) { out.push(o); continue; }
          const ks = [o.autor_id && 'a|' + o.autor_id, 't|' + clave(o.titulo)].filter(Boolean);
          let igual = null;
          for (const k of ks) { igual = (vistos.get(k) || []).find(x => Math.abs(x.v - v) <= 0.01 * x.v); if (igual) break; }
          if (igual) { if (esp(o) && !esp(out[igual.i])) out[igual.i] = o; continue; }   // se muestra la edición en castellano, si la hay
          const e = { v, i: out.length };
          for (const k of ks) { if (!vistos.has(k)) vistos.set(k, []); vistos.get(k).push(e); }
          out.push(o);
        }
        rows = out;
      }
      return rows;
    }

    function pinta() {
      const rows = seleccion(), total = rows.length, pags = Math.max(1, Math.ceil(total / POR_PAGINA));
      st.pag = Math.min(st.pag, pags);
      const ini = (st.pag - 1) * POR_PAGINA, vis = rows.slice(ini, ini + POR_PAGINA);
      // Cabeceras ordenables: flecha gris en todas, negra en la columna que ordena el ranking (de mayor a menor).
      const th = (k, txt, pl, ud) => thOrden(k, txt, st.ord, pl, ud);
      const aut = st.tipo === 'autores', C = cols();
      // Barra bajo cada cifra: proporcional al máximo de la columna en la selección actual (logarítmica para recuentos e ILNC).
      const escala = (campo, tipo) => escalaDe(rows, campo, tipo), celda = celdaN;
      const nombre = r => {
        if (esObra()) return `<td class="nom"><span class="l1" title="${esc(r.titulo)}">${enlace('obra', r.obra_id, r.titulo)}</span><span class="sub" title="${esc([natural(r.autor), r.anio, r.editorial].filter(Boolean).join(' · '))}">${enlace('autor', r.autor_id, natural(r.autor), r.autor_perfil === 1)}${r.autor ? ' · ' : ''}${r.anio} · ${enlace('editorial', r.editorial_id, r.editorial, r.editorial_perfil === 1)}${r.n_variantes > 1 ? ' · ' + t('rk.variantes', { n: r.n_variantes - 1 }) : ''}</span></td>`;
        const sub = aut ? ([pais(r.pais), r.epoca && t('epocac.' + r.epoca), r.genero && t('genp.' + r.genero)].filter(Boolean).map(esc).join(' · ') || NC()) : esc(tx('fam.' + r.familia_principal, ''));
        const nom = aut ? natural(r.nombre) : r.nombre;
        return `<td class="nom"><span class="l1" title="${esc(nom)}">${aut ? enlace('autor', r.persona_id, nom) : enlace('editorial', r.editorial_id, nom)}</span><span class="sub">${sub}</span></td>`;
      };
      const pos = i => `<td class="pos">${ini + i + 1}</td>`;
      const cabNombre = `<th></th><th>${t(esObra() ? 'col.obra' : aut ? 'col.autor' : 'col.editorial')}</th>`;
      let head, body;
      if (C) {            // vista de una plataforma: sus tres indicadores
        const tipo = ([c, , d]) => (d === 'ilnc' ? 'log' : /pct/.test(c) ? 'pct' : c === 'gd_media' ? 'lin' : 'log');
        const esc_ = C.map(c => escala(c[0], tipo(c)));
        head = cabNombre + C.map(([c, lab]) => th(c, t(lab), st.pl)).join('');
        body = vis.map((r, i) => `<tr>${pos(i)}${nombre(r)}${C.map(([c, , d], j) => celda(r[c], st.pl === 'wp' && vacio(r[c]) ? (esObra() ? NWPO() : NWP()) : fcol(r[c], d), esc_[j], st.pl)).join('')}</tr>`).join('');
      } else if (esObra()) {
        const esK = Object.fromEntries(KIS.map(k => [k, escala(medida(k), st.ver === 'pct' ? 'pct' : 'log')])), esDl = escala('dl_ediciones', 'log');
        const ud = k => (st.ver === 'pct' ? t('ver.pct').toLowerCase() : t('un.' + k));
        head = cabNombre + KIS.map(k => th(k, t('ord.' + k), k, ud(k))).join('') + th('dl', t('col.ed'), 'dl', t('un.dl')) + th('transv', t('col.transv'), '', '&nbsp;');
        body = vis.map((o, i) => `<tr>${pos(i)}${nombre(o)}
          ${KIS.map(k => celda(o[medida(k)], k === 'wp' && vacio(o[medida(k)]) ? NWPO() : fmed(o[medida(k)]), esK[k], k, [!vacio(o[RAW[k]]) && NFS[0].format(o[RAW[k]]) + ' ' + esc(t('un.' + k)), !vacio(o[k + '_ilnc']) && 'ILNC ' + filnc(o[k + '_ilnc']), !vacio(o[k + '_pct']) && esc(t('ver.pct').toLowerCase()) + ' ' + f(o[k + '_pct'], 1)].filter(Boolean).join(' · '))).join('')}
          ${celda(o.dl_ediciones, f(o.dl_ediciones), esDl, 'dl')}<td class="tv">${casillas(o)}</td></tr>`).join('');
      } else {
        const esK = Object.fromEntries(KIS.map(k => [k, escala(medida(k), st.ver === 'pp' ? 'pct' : st.ver === 'valor' ? 'log' : 'lin')]));
        const udA = k => (st.ver === 'valor' ? t('un.' + k) : t('ver.' + st.ver));
        const titA = (a, k) => [!vacio(a[RAW[k]]) && NFS[0].format(a[RAW[k]]) + ' ' + esc(t('un.' + k)), !vacio(a[k + '_h']) && 'h ' + f(a[k + '_h']), !vacio(a[k + '_pp10']) && esc(t('ver.pp')) + ' ' + f(a[k + '_pp10'], 1)].filter(Boolean).join(' · ');
        const esI = escala('n_obras_incluidas', 'lin'), esP = escala('pct_incluidas', 'pct');
        head = cabNombre + th('incl', t('col.obras_top')) + th('pctincl', t('col.pct_top')) + KIS.map(k => th(k, t('ord.' + k), k, udA(k))).join('');
        body = vis.map((a, i) => `<tr>${pos(i)}${nombre(a)}${celda(a.n_obras_incluidas, f(a.n_obras_incluidas), esI)}${celda(a.pct_incluidas, f(a.pct_incluidas, 1), esP)}
          ${KIS.map(k => celda(a[medida(k)], k === 'wp' && vacio(a[medida(k)]) ? NWP() : fmed(a[medida(k)]), esK[k], k, k === 'wp' && vacio(a[medida(k)]) ? '' : titA(a, k))).join('')}</tr>`).join('');
      }
      let rec = `${f(total)} ${t(st.tipo)}`;
      const campo = C ? st.ord : KIS.includes(st.ord) ? medida(st.ord) : null;
      if (campo) rec += ' · ' + t('rk.con_dato', { n: f(rows.filter(r => !vacio(r[campo])).length) });
      $('#recuento').innerHTML = rec;
      $('#tabla').innerHTML = total ? `<table${C ? ' class="una"' : ''}><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>` : `<p class="aviso">${t('sin_resultados')}</p>`;
      $('#pag').innerHTML = pags > 1 ? `<button data-p="${st.pag - 1}"${st.pag === 1 ? ' disabled' : ''}>${t('rk.ant')}</button><span>${t('rk.pag', { a: f(st.pag), b: f(pags) })}</span><button data-p="${st.pag + 1}"${st.pag === pags ? ' disabled' : ''}>${t('rk.sig')}</button>` : '';
      const notas = C ? [esObra() ? 'nota.pl.obra' : 'nota.pl.agente', st.pl === 'gd' ? 'nota.pl.gd' : st.pl === 'cc' ? 'nota.pl.cc' : st.pl === 'ol' ? 'nota.pl.ol' : st.pl === 'wp' && esObra() ? 'nota.pl.wp' : st.pl === 'rb' && esObra() ? 'nota.ilnc' : null, esObra() ? 'nota.variantes' : null]
        : esObra() ? [st.ver === 'valor' ? 'nota.bruto' : null, 'nota.transv', 'nota.variantes'] : [st.ver === 'valor' ? 'nota.bruto.ag' : st.ver === 'h' ? 'nota.h' : 'nota.pp'];
      $('#notas').innerHTML = notasP(['nota.orden', ...notas, 'nota.barras'].filter(Boolean).map(k => t(k)),
        (esObra() && !C ? ' ' + leyendaCasillas() : '')   // leyenda de las casillas, dentro del mismo párrafo
        + ` <span class="aviso-exp">${t('aviso.exp', { equipo: `<a href="acerca.html#ac-equipo">${t('aviso.equipo')}</a>` })}</span>`);
      url();
    }

    function controles() {
      // Selectores de vista en una retícula (no en filas). Periodo y «Mostrar» subrayan con su color; cada plataforma con el suyo.
      // El orden no tiene selector: se elige pulsando la cabecera de la columna (flecha).
      const grupo = (cls, rot, lista, actual, attr, lab, pl) => `<div class="grupo ${cls}" role="group" aria-label="${esc(rot)}"><span class="rot">${rot}</span><div class="seg">${
        lista.map(v => `<button data-${attr}="${v}" class="${[v === actual ? 'activo' : '', pl && pl(v) ? 'pl p-' + pl(v) : ''].filter(Boolean).join(' ')}" aria-pressed="${v === actual}">${lab(v)}</button>`).join('')}</div></div>`;
      const defs = filtros();
      const activos = defs.filter(([k]) => st.f[k]).map(([k, rot, lista]) => {
        const v = (lista.find(([x]) => x === st.f[k]) || [, st.f[k]])[1];
        return `<button class="chip" data-quita="${k}" title="${esc(t('f.quitar'))}">${esc(rot)}: <b>${esc(v)}</b> <span aria-hidden="true">×</span></button>`;
      });
      const ki = st.pl === 'ki';
      const n = (st.per !== 'global') + (st.pl !== 'ki') + (!cols() && st.ver !== VISTAS()[0]) + Object.keys(st.f).length + (st.nom ? 1 : 0);
      $('#controles').innerHTML = `<div class="panel${st.abierto ? '' : ' plegado'}">
        <button class="plegar" id="plegar" aria-expanded="${!!st.abierto}">${t('f.vista_filtros')}${n ? ` (${n})` : ''}<span aria-hidden="true">${st.abierto ? '▴' : '▾'}</span></button>
        <div class="vista">
          ${grupo('g-per', t('rk.periodo'), PERIODOS, st.per, 'per', v => (v === 'global' ? t('per.global') : v))}
          <div class="grupo g-pl" role="group" aria-label="${esc(t('rk.plataforma'))}"><span class="rot">${t('rk.plataforma')}</span>
            <div class="seg seg-ki"><button data-pl="ki" class="${ki ? 'activo' : ''}" aria-pressed="${ki}" data-ayuda="${esc(t('ay.ki'))}">${t('pl.ki')}</button><span class="g-ver ver-ki${ki ? '' : ' inactivo'}" role="group" aria-label="${esc(t('rk.ver'))}"><span class="rot-in">${t('rk.ver')}</span>${
              VISTAS_KI().map(v => `<button data-ver="${v}" class="${ki && v === st.ver ? 'activo' : ''}" aria-pressed="${ki && v === st.ver}" data-ayuda="${esc(t(v === 'valor' ? (esObra() ? 'ay.valor.obra' : 'ay.valor.ag') : 'ay.' + v))}">${t('ver.' + v)}</button>`).join('')}</span></div>
            <div class="seg seg-pl">${PLATS.filter(p => p !== 'ki').map(p => `<button data-pl="${p}" class="pl p-${p}${p === st.pl ? ' activo' : ''}" aria-pressed="${p === st.pl}" data-ayuda="${esc(t('ay.' + p))}">${t('pl.' + p)}</button>`).join('')}</div></div>
        </div>
        <div class="filtros" style="--n:${defs.length}">${defs.map(([k, rot, lista]) => `<label${st.f[k] ? ' class="usado"' : ''}><span title="${esc(rot)}">${rot}</span><select data-f="${k}"><option value="">${t('f.todos')}</option>${lista.map(([v, l]) => `<option value="${esc(v)}"${st.f[k] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}
          <label class="f-nom${st.nom ? ' usado' : ''}"><span>${t('f.nombre')}</span><input type="search" id="nom" value="${esc(st.nom)}"></label></div>
        ${activos.length || st.nom ? `<div class="activos">${activos.join('')}<button class="limpiar" id="limpiar">${t('f.limpiar')}</button></div>` : ''}
      </div>`;
    }

    async function monta() {
      ajusta();
      titulo(`${t('nav.rankings')}: ${t('rk.' + st.tipo)}`);
      pon(`<div class="pestanas">${['obras', 'autores', 'editoriales'].map(x => `<a href="rankings.html?tipo=${x}" data-tipo="${x}"${x === st.tipo ? ' class="activo"' : ''}>${ICO_ENT[x]}${t('rk.' + x)}</a>`).join('')}</div>
        <div id="controles"></div><p class="recuento" id="recuento">${t('cargando')}</p>
        <div class="tabla-caja" id="tabla"></div><div class="pag" id="pag"></div><div class="notas" id="notas"></div>`);
      DATA = await datos(st.tipo + '.csv');
      const validos = new Set(filtros().map(d => d[0]));
      Object.keys(st.f).forEach(k => { if (!validos.has(k)) delete st.f[k]; });
      controles(); pinta();
    }

    $('#main').addEventListener('click', e => {
      const cab = e.target.closest('th[data-ord]');
      if (cab) { st.ord = cab.dataset.ord; st.pag = 1; controles(); pinta(); return; }
      const b = e.target.closest('button, a[data-tipo]'); if (!b) return;
      if (b.id === 'plegar') { st.abierto = !st.abierto; controles(); return; }
      if (b.dataset.pl) { st.pl = b.dataset.pl; st.ord = ''; st.ver = ''; st.pag = 1; ajusta(); controles(); pinta(); return; }
      if (b.dataset.tipo) { e.preventDefault(); st.tipo = b.dataset.tipo; st.ord = ''; st.ver = ''; st.pag = 1; st.f = {}; st.nom = ''; monta(); return; }
      if (b.id === 'limpiar') { st.f = {}; st.nom = ''; st.pag = 1; controles(); pinta(); return; }
      if (b.dataset.quita) { delete st.f[b.dataset.quita]; st.pag = 1; controles(); pinta(); return; }
      if (b.dataset.p) { st.pag = +b.dataset.p; pinta(); window.scrollTo({ top: $('#recuento').offsetTop - 12 }); return; }
      // «Mostrar» va junto a «Indicadores clave»: si se pulsa con otra familia elegida, vuelve a los indicadores clave
      if (b.dataset.ver && st.pl !== 'ki') { st.pl = 'ki'; st.ord = ''; st.ver = b.dataset.ver; st.pag = 1; ajusta(); controles(); pinta(); return; }
      for (const k of ['per', 'ver', 'ord']) if (b.dataset[k]) { st[k] = b.dataset[k]; st.pag = 1; controles(); pinta(); return; }
    });
    $('#main').addEventListener('change', e => {
      const s = e.target.closest('select[data-f]'); if (!s) return;
      if (s.value) st.f[s.dataset.f] = s.value; else delete st.f[s.dataset.f];
      st.pag = 1; controles(); pinta();
    });
    let espera = null;
    $('#main').addEventListener('input', e => {
      if (e.target.id !== 'nom') return;
      clearTimeout(espera);
      espera = setTimeout(() => { st.nom = e.target.value.trim(); st.pag = 1; pinta(); e.target.closest('label').classList.toggle('usado', !!st.nom); }, 180);
    });
    await monta();
  }

  // ------------------------------------------------------------------ piezas comunes de tablas (ranking y perfiles)
  // Barra bajo cada cifra: proporcional al máximo de la columna (logarítmica para recuentos e ILNC).
  const escalaDe = (rows, campo, tipo) => {
    if (tipo === 'pct') return v => Math.max(0, Math.min(100, v));
    let mx = 0;
    for (const r of rows) { const v = r[campo]; if (!vacio(v) && v > mx) mx = v; }
    if (!(mx > 0)) return () => 0;
    return tipo === 'log' ? v => (100 * Math.log10(1 + Math.max(0, v))) / Math.log10(1 + mx) : v => (100 * Math.max(0, v)) / mx;
  };
  const celdaN = (v, txt, w, pl, tit) => `<td class="n${pl ? ' p-' + pl : ''}"${tit ? ` title="${tit}"` : ''}>${txt}${vacio(v) || !w ? '' : `<span class="db" aria-hidden="true"><i style="width:${w(v).toFixed(1)}%"></i></span>`}</td>`;
  // Cabecera ordenable: flecha gris en todas, negra en la columna que ordena (de mayor a menor); debajo, la unidad.
  const thOrden = (k, txt, actual, pl, ud, attr = 'ord') => `<th class="n clic${pl ? ' pl p-' + pl : ''}${actual === k ? ' orden' : ''}" data-${attr}="${k}" title="${esc(t('rk.ordenar_por', { c: txt }))}"${actual === k ? ' aria-sort="descending"' : ''}>${txt}<span class="flecha" aria-hidden="true">${actual === k ? '▼' : '▾'}</span>${ud ? `<span class="ud">${ud}</span>` : ''}</th>`;
  // Al pasar el ratón por la cifra de una obra: valor bruto, ILNC y percentil
  const titCelda = (o, k) => [!vacio(o[RAW[k]]) && NFS[0].format(o[RAW[k]]) + ' ' + esc(t('un.' + k)), !vacio(o[k + '_ilnc']) && 'ILNC ' + filnc(o[k + '_ilnc']),
    !vacio(o[k + '_pct']) && esc(t('ver.pct').toLowerCase()) + ' ' + f(o[k + '_pct'], 1)].filter(Boolean).join(' · ');
  // Barras horizontales en HTML (temas y autores de una editorial); total opcional para el porcentaje
  const barrasH = (pares, total, cls) => {
    const mx = Math.max(1, ...pares.map(p => p[1]));
    return `<div class="barras-h${cls ? ' ' + cls : ''}">${pares.map(([lab, n]) => `<div class="bh"><span class="bh-l">${lab}</span><span class="bh-b"><i style="width:${((100 * n) / mx).toFixed(1)}%"></i></span><span class="bh-n">${f(n)}${total ? ` <span class="gris">${f((100 * n) / total, 1)}${PC}</span>` : ''}</span></div>`).join('')}</div>`;
  };

  // ------------------------------------------------------------------ piezas de perfil
  const dato = (rot, val) => (val == null ? '' : `<div><dt>${rot}</dt><dd>${val}</dd></div>`);
  const sn = v => (vacio(v) ? null : t(v ? 'si' : 'no'));
  // «Más datos» agrupado: un bloque por tema (corpus, cada plataforma con su color, otros); los bloques sin datos no se muestran
  const grupos = lista => `<div class="datos-grupos">${lista.map(([rot, pl, items, ancho]) => {
    const html = items.join('');
    return html ? `<section class="dg${pl ? ' p-' + pl : ''}${ancho ? ' ancho' : ''}"><h3>${pl ? '<i class="punto"></i>' : ''}${rot}</h3><dl class="datos-lista">${html}</dl></section>` : '';
  }).join('')}</div>`;
  const procedencia = extra => `<section class="procedencia"><h2>${t('pf.procedencia')}</h2><p>${t('pf.proc.txt')}</p>${extra ? `<p>${extra}</p>` : ''}</section>`;
  const noEncontrado = () => { titulo(''); pon(`<p class="aviso">${t('pf.no_encontrado')}</p>`); };
  const lazy = (id, promesa) => promesa.then(html => { const el = document.getElementById(id); if (el) el.innerHTML = html; indice(); }).catch(() => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
  // Índice fijo de la ficha: un enlace por sección (se rehace cuando llegan las secciones que se cargan aparte)
  function indice() {
    const nav = $('#indice'); if (!nav) return;
    const hs = [...document.querySelectorAll('#main h2[data-ix]')];
    hs.forEach(h => { h.id = 's-' + h.dataset.ix; });
    nav.innerHTML = hs.map(h => `<a href="#${h.id}">${esc(t('ix.' + h.dataset.ix))}</a>`).join('');
  }
  const navIndice = () => `<nav class="indice" id="indice" aria-label="${esc(t('pf.indice'))}"></nav>`;

  // Tablas de obras de los perfiles de autor y de editorial: como el ranking (valores brutos, columnas y filas iguales,
  // barras en las celdas y orden pulsando la cabecera).
  const TABLAS = {}, COLS_PF = [...KIS.map(k => [k, RAW[k]]), ['dl', 'dl_ediciones']];
  function pintaTablaPerfil(id) {
    const { filas, nombre, maximo, ord } = TABLAS[id], campo = (COLS_PF.find(c => c[0] === ord) || [])[1];
    const orden = !campo ? filas : [...filas].sort((a, b) => { const va = a.o[campo], vb = b.o[campo]; return vacio(va) ? (vacio(vb) ? 0 : 1) : vacio(vb) ? -1 : vb - va; });
    const os = filas.map(x => x.o), es = Object.fromEntries(COLS_PF.map(([k, c]) => [k, escalaDe(os, c, 'log')]));
    const head = `<th></th><th>${t('col.obra')}</th>${COLS_PF.map(([k]) => thOrden(k, k === 'dl' ? t('col.ed') : t('ord.' + k), ord, k, t('un.' + k), 'tord')).join('')}${thOrden('transv', t('col.transv'), ord, '', '&nbsp;', 'tord')}`;
    const body = orden.slice(0, maximo).map((x, i) => `<tr><td class="pos">${i + 1}</td>${nombre(x)}${COLS_PF.map(([k, c]) => celdaN(x.o[c], k === 'wp' && vacio(x.o[c]) ? NWPO() : f(x.o[c]), es[k], k, k === 'dl' ? '' : titCelda(x.o, k))).join('')}<td class="tv">${casillas(x.o)}</td></tr>`).join('');
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  function tablaPerfil(id, filas, nombre, notas, maximo = 100) {
    TABLAS[id] = { filas, nombre, maximo, ord: 'transv' };
    return `<div class="tabla-caja tabla-rk" id="${id}">${pintaTablaPerfil(id)}</div>
      <div class="notas">${notasP([t('nota.orden'), ...notas, filas.length > maximo ? t('pf.primeras', { a: f(maximo), b: f(filas.length) }) : ''], ' ' + leyendaCasillas())}</div>`;
  }
  const tablaObras = lista => tablaPerfil('t-obras', unicas(lista).map(o => ({ o })), ({ o }) => {
    const sub = [natural(o.autor), o.anio, o.editorial].filter(Boolean).join(' · ');
    return `<td class="nom"><span class="l1" title="${esc(o.titulo)}">${enlace('obra', o.obra_id, o.titulo)}</span><span class="sub" title="${esc(sub)}">${esc(sub)}</span></td>`;
  }, [t('nota.bruto')]);
  // Perfil de editorial: cada obra con las ediciones de esa editorial (título, años, lengua) y los indicadores de la obra.
  function tablaObrasEditorial(lista, propias) {
    const gr = new Map();                       // variantes de título de una misma obra: una fila con todas sus ediciones
    lista.forEach(o => { const g = gr.get(o.grupo); if (g) g.ed.push(...(propias.get(o.obra_id) || [])); else gr.set(o.grupo, { o, ed: [...(propias.get(o.obra_id) || [])] }); });
    const filas = [...gr.values()].map(({ o, ed }) => {
      const cuenta = new Map(); ed.forEach(e => { if (e.titulo) cuenta.set(e.titulo, (cuenta.get(e.titulo) || 0) + 1); });
      const tit = cuenta.size ? [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0][0] : o.titulo;
      const anios = ed.map(e => e.anio).filter(a => !vacio(a)), a0 = Math.min(...anios), a1 = Math.max(...anios);
      const lenguas = [...new Set(ed.flatMap(e => String(e.lengua).split('|')).filter(Boolean))].join('|');
      const sub = [natural(o.autor), anios.length ? (a0 === a1 ? a0 : `${a0}–${a1}`) : '', lengua(lenguas),
        ed.length === 1 ? t('pf.ed.sub1') : t('pf.ed.sub', { n: f(ed.length) }), tit !== o.titulo ? t('pf.ed.obra', { t: o.titulo }) : ''].filter(Boolean).join(' · ');
      return { o, tit, sub };
    });
    return tablaPerfil('t-ediciones', filas, x => `<td class="nom"><span class="l1" title="${esc(x.tit)}">${enlace('obra', x.o.obra_id, x.tit)}</span><span class="sub" title="${esc(x.sub)}">${esc(x.sub)}</span></td>`, [t('pf.ed.nota'), t('nota.bruto')]);
  }

  // Ancho de las gráficas de las fichas: el de la página (con un mínimo, para que en el móvil se desplacen en vez de encoger el texto)
  const anchoG = () => Math.max(480, Math.min(1100, Math.round(($('#main') || {}).clientWidth || 720)));
  // Ediciones en el tiempo: una fila por editorial y un punto por año (su tamaño, las ediciones de ese año)
  function edicionesTiempo(rows) {
    const con = rows.filter(e => !vacio(e.anio));
    if (con.length < 2) return '';
    const porEd = new Map();
    con.forEach(e => {
      const k = e.editorial || '—', x = porEd.get(k) || { nombre: k, lenguas: new Set(), anios: new Map(), n: 0 };
      x.n++; String(e.lengua || '').split('|').filter(Boolean).forEach(l => x.lenguas.add(l)); x.anios.set(+e.anio, (x.anios.get(+e.anio) || 0) + 1); porEd.set(k, x);
    });
    let filas = [...porEd.values()].sort((a, b) => b.n - a.n);
    if (filas.length > 12) {
      const resto = filas.slice(11), otras = { nombre: t('pf.otras_ed', { n: resto.length }), lenguas: new Set(), anios: new Map(), n: 0 };
      resto.forEach(x => x.anios.forEach((v, a) => otras.anios.set(a, (otras.anios.get(a) || 0) + v)));
      filas = filas.slice(0, 11).concat([otras]);
    }
    const anios = con.map(e => +e.anio), a0 = Math.min(...anios), a1 = Math.max(...anios), span = Math.max(1, a1 - a0);
    const W = anchoG(), ml = Math.round(Math.min(280, W * 0.3)), mr = 14, fh = 26, maxc = Math.floor(ml / 6.4), H = filas.length * fh + 30, mx = Math.max(...filas.flatMap(x => [...x.anios.values()]));
    const X = a => (a0 === a1 ? (ml + W - mr) / 2 : ml + ((a - a0) / span) * (W - ml - mr));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('pf.ed.tiempo'))}">`;
    filas.forEach((x, i) => {
      const y = 14 + i * fh, lab = x.nombre + (x.lenguas.size ? ` (${lengua([...x.lenguas].join('|'))})` : '');
      s += `<text x="0" y="${y + 4}" class="et">${esc(lab.length > maxc ? lab.slice(0, maxc - 1) + '…' : lab)}<title>${esc(lab)}</title></text><line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" class="guia"/>`;
      x.anios.forEach((v, a) => { s += `<circle cx="${X(a).toFixed(1)}" cy="${y}" r="${(3 + 7 * Math.sqrt(v / mx)).toFixed(1)}" class="ed-pt"><title>${esc(x.nombre)}, ${a}: ${esc(v === 1 ? t('pf.ed.sub1') : t('pf.ed.sub', { n: v }))}</title></circle>`; });
    });
    const paso = span > 15 ? 5 : span > 6 ? 2 : 1;
    for (let a = Math.ceil(a0 / paso) * paso; a <= a1; a += paso) s += `<text x="${X(a).toFixed(1)}" y="${H - 4}" text-anchor="middle">${a}</text>`;
    return `<div class="grafica grafica-ed">${s}</svg></div><p class="gris nota-g">${t('pf.ed.tiempo.nota')}</p>`;
  }

  // Constelación de obras: x = año, y = valoraciones en GD (escala log.), tono = transversalidad; cada punto lleva a la obra
  function constelacion(lista, campoAnio) {
    const rows = unicas(lista).filter(o => !vacio(o[campoAnio])).sort((a, b) => a.transversalidad - b.transversalidad);
    if (!rows.length) return '';
    const W = anchoG(), H = 340, ml = 92, mr = 12, mt = 12, mb = 26, yBase = H - mb, ySin = yBase - 6, yBot = yBase - 28, yTop = mt;
    const anios = rows.map(o => +o[campoAnio]), a0 = Math.min(...anios), a1 = Math.max(...anios), span = Math.max(1, a1 - a0);
    const vals = rows.map(o => o.gd_valoraciones).filter(v => !vacio(v) && v > 0);
    const lmin = vals.length ? Math.floor(Math.log10(Math.min(...vals))) : 0, lmax = vals.length ? Math.max(lmin + 1, Math.ceil(Math.log10(Math.max(...vals)))) : 1;
    const X = a => ml + 8 + (a0 === a1 ? (W - ml - mr - 16) / 2 : ((a - a0) / span) * (W - ml - mr - 16));
    const Y = v => yBot - ((Math.log10(v) - lmin) / (lmax - lmin)) * (yBot - yTop);
    const salto = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return ((h >>> 0) % 1000) / 1000 - 0.5; };
    const ancho = Math.min(14, ((W - ml - mr) / (span + 1)) * 0.7);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('pf.const.titulo'))}">`;
    for (let e = lmin; e <= lmax; e++) { const y = Y(10 ** e).toFixed(1); s += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" class="guia"/><text x="${ml - 8}" y="${(+y + 4).toFixed(1)}" text-anchor="end">${NFC.format(10 ** e)}</text>`; }
    s += `<line x1="${ml}" x2="${W - mr}" y1="${ySin}" y2="${ySin}" class="guia"/><text x="${ml - 8}" y="${ySin + 4}" text-anchor="end">${esc(t('pf.const.sin'))}</text>`;
    const paso = span > 15 ? 5 : span > 6 ? 2 : 1;
    for (let a = Math.ceil(a0 / paso) * paso; a <= a1; a += paso) s += `<text x="${X(a).toFixed(1)}" y="${H - 6}" text-anchor="middle">${a}</text>`;
    rows.forEach(o => {
      const v = o.gd_valoraciones, sinDato = vacio(v) || v <= 0;
      const cx = X(+o[campoAnio]) + salto(o.obra_id) * ancho, cy = sinDato ? ySin + salto(o.obra_id + 'y') * 6 : Y(v);
      const tip = [o.titulo, o[campoAnio], sinDato ? '' : `${NFS[0].format(v)} ${t('un.gd')}`, `${t('col.transv')} ${o.transversalidad}`].filter(Boolean).join(' · ');
      s += `<a href="obra.html?id=${encodeURIComponent(o.obra_id)}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" class="cv t${o.transversalidad}"><title>${esc(tip)}</title></circle></a>`;
    });
    return `<div class="grafica grafica-c">${s}</svg></div><p class="leyenda-c">${t('pf.const.transv')} ${[1, 2, 3, 4].map(n => `<span><i class="cv-l t${n}"></i>${n}</span>`).join('')}</p>`;
  }

  // Lenguas de un conjunto de ediciones: barra apilada (español, catalán, gallego, euskera y el resto)
  function barraLenguas(eds, notaKey) {
    const PRIN = ['spa', 'cat', 'glg', 'baq'], n = new Map();
    let total = 0;
    eds.forEach(e => String(e.lengua || '').split('|').filter(Boolean).forEach(l => { const k = PRIN.includes(l) ? l : 'otras'; n.set(k, (n.get(k) || 0) + 1); total++; }));
    if (!total) return '';
    const segs = [...PRIN, 'otras'].filter(k => n.get(k)).map(k => [k, n.get(k)]);
    const lab = k => (k === 'otras' ? t('pf.lenguas.otras') : lengua(k)), pc = v => f((100 * v) / total, 1) + PC;
    return `<h2 data-ix="lenguas">${t('pf.lenguas')}</h2><div class="apilada" role="img" aria-label="${esc(segs.map(([k, v]) => `${lab(k)} ${pc(v)}`).join(', '))}">${
      segs.map(([k, v]) => `<span class="lg-${k}" style="width:${((100 * v) / total).toFixed(2)}%" title="${esc(lab(k))}: ${f(v)} (${pc(v)})"></span>`).join('')}</div>
      <p class="leyenda">${segs.map(([k, v]) => `<span><i class="lg-${k}"></i>${esc(lab(k))} <b>${pc(v)}</b></span>`).join('')}</p><p class="gris nota-g">${t(notaKey, { n: f(eds.length) })}</p>`;
  }

  // Citar la ficha y descargar sus datos (CSV generado en el navegador a partir de las mismas filas)
  const DESCARGAS = {};
  const aCSV = rows => {
    if (!rows.length) return '';
    const cols = Object.keys(rows[0]).filter(c => !c.startsWith('_'));
    const q = v => { if (vacio(v)) return ''; const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return [cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n');
  };
  function citarDescargar(tipo, nombre, fich, datosCSV, obrasCSV) {
    const hoy = new Date().toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
    DESCARGAS.datos = [fich + '.csv', datosCSV]; DESCARGAS.obras = obrasCSV && obrasCSV.length ? [fich + '_obras.csv', obrasCSV] : null;
    return `<h2 data-ix="citar">${t('pf.citar_desc')}</h2><p class="cita" id="cita-ficha">${esc(t('pf.cita.' + tipo, { t: nombre, u: location.href.split('#')[0], d: hoy }))}</p>
      <p class="acciones"><button class="boton" data-copiar="cita-ficha">${t('pf.copiar')}</button><button class="boton" data-csv="datos">${t('pf.descargar')}</button>${obrasCSV && obrasCSV.length ? `<button class="boton" data-csv="obras">${t('pf.descargar_obras')}</button>` : ''}</p>`;
  }
  // Acciones de los perfiles: ordenar sus tablas, desplegar las ediciones, copiar la cita y descargar sus datos
  document.addEventListener('click', e => {
    const th = e.target.closest('th[data-tord]');
    if (th) { const caja = th.closest('.tabla-rk'); if (caja && TABLAS[caja.id]) { TABLAS[caja.id].ord = th.dataset.tord; caja.innerHTML = pintaTablaPerfil(caja.id); } return; }
    const b = e.target.closest('button[data-plegar], button[data-copiar], button[data-csv]'); if (!b) return;
    if (b.dataset.plegar) { const abierta = document.getElementById(b.dataset.plegar).classList.toggle('abierta'); b.textContent = abierta ? t('pf.ed.menos') : b.dataset.txt; return; }
    if (b.dataset.copiar) {
      const txt = document.getElementById(b.dataset.copiar).textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { b.textContent = t('pf.copiado'); setTimeout(() => { b.textContent = t('pf.copiar'); }, 2000); }).catch(() => {});
      return;
    }
    const d = DESCARGAS[b.dataset.csv]; if (!d) return;
    const url = URL.createObjectURL(new Blob(['\ufeff' + aCSV(d[1])], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = d[0]; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const serieWP = (tipo, id) => datos('series.csv').then(s => {
    const pares = s.filter(r => r.entidad_tipo === tipo && r.entidad_id === id).sort((a, b) => a.anio - b.anio).map(r => [String(r.anio), r.valor || 0]);
    return pares.length ? `<h2>${t(tipo === 'obra' ? 'pf.wp_anual' : 'pf.wp_anual_autor')}</h2>${barras(pares, true, 'serie-wp')}` : '';
  });

  // Cabecera común de las fichas: una cifra por plataforma (dato bruto y puesto) y los ejes de la escalera de cuatro tramos
  const cifraPf = (k, v, extra, nc) => `<div class="cifra p-${k}"><span class="pl">${PLAT[k]}</span><b${vacio(v) ? '' : ` title="${NFS[0].format(v)} ${esc(t('un.' + k))}"`}>${vacio(v) ? (nc || NC()) : v >= 1e6 ? NFC.format(v) : NFS[0].format(v)}</b><span class="ud">${t('un.' + k)}</span><span class="pu">${extra}</span></div>`;
  const ejesPf = val => `<div class="fila ejes"><div></div><div class="escalera-ejes">${[1, 2, 3, 4].map(i => `<span>${t('pf.tramo.' + i)}</span>`).join('')}</div><div class="val">${val}</div></div>`;

  // ------------------------------------------------------------------ perfil de obra
  async function perfilObra() {
    const id = Q.get('id'), obras = await datos('obras.csv'), o = obras.find(x => x.obra_id === id);
    if (!o) return noEncontrado();
    titulo(o.titulo);
    const variantes = o.n_variantes > 1 ? obras.filter(x => x.grupo === o.grupo && x.obra_id !== id) : [];
    const ctx = [enlace('autor', o.autor_id, natural(o.autor), o.autor_perfil === 1), String(o.anio), enlace('editorial', o.editorial_id, o.editorial, o.editorial_perfil === 1),
      esc(tx('tema.' + o.thema_n2, o.thema_n2)), o.es_traduccion === 1 && o.lengua_original !== 'spa' ? esc(t('pf.traduccion') + (o.lengua_original ? ` (${lengua(o.lengua_original)})` : '')) : ''].filter(Boolean).join(' · ');
    // Cifras de cabecera: el dato bruto de cada plataforma y su puesto entre las obras de Letralia TOP10 de su tema y periodo
    const mismos = unicas(obras.filter(x => x.familia === o.familia && x.corte === o.corte && x.grupo !== o.grupo)).concat([o]);
    const puesto = c => { const v = o[c]; if (vacio(v)) return ''; const con = mismos.filter(x => !vacio(x[c])); return t('pf.puesto', { a: f(con.filter(x => x[c] > v).length + 1), b: f(con.length) }); };
    // Escalera de percentiles: cuatro tramos del mismo ancho (mitad baja, mitad alta, top 10 %, top 1 %)
    const tramo = p => (p < 50 ? p / 2 : p < 90 ? 25 + ((p - 50) / 40) * 25 : p < 99 ? 50 + ((p - 90) / 9) * 25 : 75 + Math.min(1, p - 99) * 25);
    const fila = k => {
      const v = o[RAW[k]], p = o[k + '_pct'];
      const marca = o[k + '_top1'] ? ' · top 1' + PC : o[k + '_top10'] ? ' · top 10' + PC : '';
      const val = vacio(v) ? NC() : vacio(p) ? `<span class="sub">${t('pf.refpeq')}</span>` : `<b>${f(p, 1)}</b><span class="sub">ILNC ${filnc(o[k + '_ilnc'])}${marca}</span>`;
      return `<div class="fila p-${k}"><div><i class="punto"></i>${t('ki.' + k)}</div><div class="escalera">${'<span></span>'.repeat(4)}${vacio(p) ? '' : `<i style="left:${tramo(p).toFixed(1)}%" title="${esc(t('pf.percentil'))} ${f(p, 1)}"></i>`}</div><div class="val">${val}</div></div>`;
    };
    const enlaces = [o.gd_url && `<a href="${esc(o.gd_url)}">GD</a>`, o.wikipedia_url && `<a href="${esc(o.wikipedia_url)}">Wikipedia</a>`,
      o.wikidata_qid && `<a href="https://www.wikidata.org/wiki/${esc(o.wikidata_qid)}">Wikidata</a>`,
      o.openlibrary_work && `<a href="https://openlibrary.org/works/${esc(o.openlibrary_work)}">Open Library</a>`].filter(Boolean);
    pon(`${volver()}<p class="tipo">${t('tipo.obra')}</p><h1>${esc(o.titulo)}</h1><p class="contexto">${ctx}</p>
      ${navIndice()}
      <div class="cifras">${KIS.map(k => cifraPf(k, o[RAW[k]], puesto(RAW[k]))).join('')}${cifraPf('dl', o.dl_ediciones, vacio(o.dl_editoriales) ? '' : t(o.dl_editoriales === 1 ? 'pf.n_editorial1' : 'pf.n_editoriales', { n: f(o.dl_editoriales) }))}</div>
      <p class="notas-c">${t('pf.cifras.nota', { fam: esc(tx('fam.' + o.familia, o.familia)), per: o.corte })}</p>
      <h2 data-ix="retrato">${t('pf.retrato')}</h2><p class="gris">${t('pf.retrato.obra')}</p>
      <div class="retrato retrato-obra">${ejesPf(t('pf.percentil'))}
        ${KIS.map(fila).join('')}
        <div class="fila"><div>${t('pf.transv')}</div><div>${casillas(o)}</div><div class="val">${t('pf.transv.txt', { n: o.transversalidad })}</div></div>
      </div>
      <h2 data-ix="datos">${t('pf.mas')}</h2>${grupos([
        [t('ki.gd'), 'gd', [dato(t('pf.d.gd_resenas'), vacio(o.gd_resenas) ? null : f(o.gd_resenas)), dato(t('pf.d.gd_media'), vacio(o.gd_media) ? null : f(o.gd_media, 2))]],
        [t('ki.cc'), 'cc', [dato(t('pf.d.cc_ejemplares'), vacio(o.cc_ejemplares) ? null : f(o.cc_ejemplares)), dato(t('pf.d.cc_bibliotecas'), vacio(o.cc_bibliotecas) ? null : f(o.cc_bibliotecas)), dato(t('pf.d.cc_redes'), vacio(o.cc_redes) ? null : f(o.cc_redes))]],
        [t('ki.rb'), 'rb', [dato(t('pf.d.rb_ediciones'), vacio(o.rb_ediciones) ? null : f(o.rb_ediciones))]],
        [t('ki.wp'), 'wp', [dato(t('pf.d.wp_12m'), vacio(o.wp_vistas_12m) ? null : f(o.wp_vistas_12m)), dato(t('pf.d.wp_idiomas'), vacio(o.wp_idiomas) ? null : f(o.wp_idiomas))]],
        [t('ki.dl'), 'dl', [dato(t('pf.d.dl_editoriales'), f(o.dl_editoriales)), dato(t('pf.d.dl_anios'), f(o.dl_anios))]],
        ['Wikidata', '', [dato(t('pf.d.wd_premios'), o.wd_premios ? f(o.wd_premios) : null), dato(t('pf.d.wd_adapt'), o.wd_adaptaciones ? t('si') : null)]],
        ['Open Library', 'ol', [dato(t('pf.d.ol_ed'), vacio(o.ol_ediciones) ? null : f(o.ol_ediciones)), dato(t('pf.d.ol_rev'), vacio(o.ol_revisiones) ? null : f(o.ol_revisiones)),
          dato(t('pf.d.ol_ia_ed'), vacio(o.ol_ia_ediciones) ? null : f(o.ol_ia_ediciones))]],
        [t('pf.g.otros'), '', [dato(t('col.lengua'), esc(lengua(o.lengua))), dato(t('pf.d.premio'), o.premio ? esc(o.premio) : null)]],
      ])}
      <div id="serie"></div>
      <h2 data-ix="ediciones">${t('pf.ediciones')}</h2><div id="ediciones"><p class="cargando">${t('cargando')}</p></div>
      ${variantes.length ? `<h2>${t('pf.variantes')}</h2><ul class="enlaces-lista">${variantes.map(v => `<li>${enlace('obra', v.obra_id, v.titulo)}<span class="sub">${v.anio} · ${esc(v.editorial)} · ${casillas(v)}</span></li>`).join('')}</ul>` : ''}
      ${enlaces.length ? `<h2 data-ix="enlaces">${t('pf.enlaces')}</h2><p>${enlaces.join(' · ')}</p>` : ''}
      ${citarDescargar('obra', o.titulo, 'letralia_obra_' + id, [o], null)}
      ${procedencia()}`);
    indice();
    if (!vacio(o.wp_vistas)) lazy('serie', serieWP('obra', id));
    lazy('ediciones', Promise.all([datos('ediciones.csv'), datos('editoriales.csv')]).then(([ed, eds]) => {
      const perfilesEd = new Set(eds.map(x => x.editorial_id));
      const rows = ed.filter(e => e.obra_id === id).sort((a, b) => (a.anio || 0) - (b.anio || 0));
      const conTitulo = rows.some(e => e.titulo);       // columna de título solo si alguna edición lleva otro título (traducciones)
      const plegada = rows.length > 10, ver = t('pf.ed.vertodas', { n: f(Math.min(rows.length, 200)) });
      return `${edicionesTiempo(rows)}<div class="tabla-caja${plegada ? ' plegada' : ''}" id="tab-ed"><table><thead><tr><th>${t('col.isbn')}</th><th>${t('col.anio')}</th>${conTitulo ? `<th>${t('col.titulo')}</th>` : ''}<th>${t('col.editorial')}</th><th>${t('col.lengua')}</th><th>${t('col.formato')}</th></tr></thead><tbody>${
        rows.slice(0, 200).map((e, i) => `<tr${i >= 10 ? ' class="extra"' : ''}><td>${esc(e.isbn13)}</td><td>${vacio(e.anio) ? NC() : e.anio}</td>${conTitulo ? `<td>${esc(e.titulo || o.titulo)}</td>` : ''}<td>${enlace('editorial', e.editorial_id, e.editorial, perfilesEd.has(e.editorial_id))}</td><td>${esc(lengua(e.lengua))}</td><td>${esc(tx('fmt.' + e.formato, e.formato))}</td></tr>`).join('')
      }</tbody></table></div>${plegada ? `<button class="boton ver-todas" data-plegar="tab-ed" data-txt="${esc(ver)}">${ver}</button>` : ''}${rows.length > 200 ? `<div class="notas"><p>${t('pf.primeras', { a: 200, b: f(rows.length) })}</p></div>` : ''}`;
    }));
  }

  // ------------------------------------------------------------------ perfil de autor y de editorial
  async function perfilAgente(esAutor) {
    const id = Q.get('id'), clave = esAutor ? 'persona_id' : 'editorial_id';
    const todosAg = await datos(esAutor ? 'autores.csv' : 'editoriales.csv'), filasAg = todosAg.filter(a => a[clave] === id);
    if (!filasAg.length) return noEncontrado();
    const g = filasAg.find(a => a.periodo === 'global') || filasAg[0];
    const nombre = esAutor ? natural(g.nombre) : g.nombre;
    titulo(nombre);
    let per = PERIODOS.includes(Q.get('per')) && filasAg.some(a => a.periodo === Q.get('per')) ? Q.get('per') : 'global';
    const vida = esAutor && !vacio(g.anio_nacimiento) ? `${g.anio_nacimiento}–${vacio(g.anio_muerte) ? '' : g.anio_muerte}` : '';
    const ctx = esAutor ? ([pais(g.pais), g.epoca && t('epocac.' + g.epoca), g.genero && t('genp.' + g.genero), vida].filter(Boolean).map(esc).join(' · ') || NC())
      : esc(tx('fam.' + g.familia_principal, ''));
    pon(`${volver()}<p class="tipo">${t(esAutor ? (g.genero === 'F' ? 'tipo.autora' : 'tipo.autor') : 'tipo.editorial')}</p><h1>${esc(nombre)}</h1><p class="contexto">${ctx}</p>
      <div class="grupo g-per selector-perfil" id="periodos" role="group"></div>${navIndice()}
      <div id="cuerpo"><p class="cargando">${t('cargando')}</p></div><div id="serie"></div><div id="enlaces"></div>
      ${procedencia(esAutor ? t('pf.proc.autor') : '')}`);
    const obras = await datos('obras.csv'), marca = '|' + id + '|', campo = esAutor ? 'autores_ids' : 'editoriales_ids';
    const suyas = obras.filter(o => ('|' + o[campo] + '|').includes(marca));
    // Ediciones: de una editorial, las suyas propias de cada obra (las de otras editoriales no se muestran); de un autor, todas las de sus obras
    const propias = new Map(), edsObra = new Map();
    const ediciones = await datos('ediciones.csv').catch(() => []);
    if (!esAutor) {
      ediciones.forEach(e => { if (e.editorial_id === id) { if (!propias.has(e.obra_id)) propias.set(e.obra_id, []); propias.get(e.obra_id).push(e); } });
      suyas.forEach(o => { const a = (propias.get(o.obra_id) || []).map(e => e.anio).filter(x => !vacio(x)); o._anio_ed = a.length ? Math.min(...a) : o.anio; });
    } else {
      const ids = new Set(suyas.map(o => o.obra_id));
      ediciones.forEach(e => { if (ids.has(e.obra_id)) { if (!edsObra.has(e.obra_id)) edsObra.set(e.obra_id, []); edsObra.get(e.obra_id).push(e); } });
    }
    const fich = (esAutor ? 'letralia_autor_' : 'letralia_editorial_') + id;

    function cuerpo() {
      const r = filasAg.find(a => a.periodo === per);
      $('#periodos').innerHTML = `<span class="rot">${t('rk.periodo')}</span><div class="seg">` + PERIODOS.filter(p => filasAg.some(a => a.periodo === p)).map(p => `<button data-per="${p}"${p === per ? ' class="activo"' : ''}>${p === 'global' ? t('per.global') : p}</button>`).join('') + '</div>';
      // Cifras: total de sus obras en cada plataforma y su puesto entre los autores (o editoriales) con ficha del periodo
      const pares = todosAg.filter(a => a.periodo === per);
      const puesto = c => { const v = r[c]; if (vacio(v)) return ''; const con = pares.filter(x => !vacio(x[c])); return t('pf.puesto', { a: f(con.filter(x => x[c] > v).length + 1), b: f(con.length) }); };
      // Retrato: cómo se reparten sus obras con dato entre los cuatro tramos de la ficha de obra (barra = parte; cifra = cuántas)
      const fila = k => {
        const tr = String(r[k + '_tramos'] || '').split('|').map(Number), n = tr.length === 4 ? tr.reduce((a, b) => a + b, 0) : 0, pp = r[k + '_pp10'];
        const celdas = n ? tr.map((c, i) => `<span title="${esc(t('pf.tramo.' + (i + 1)))}: ${f(c)} (${f((100 * c) / n, 1)}${PC})"><i style="width:${((100 * c) / n).toFixed(1)}%"></i></span>`).join('') : '<span></span>'.repeat(4);
        const val = !n || vacio(pp) ? (k === 'wp' && !r.wp_n_obras_articulo ? NWP() : NC()) : `<b>${f(pp, 1)}${PC}</b><span class="sub">${t('pf.pp.veces', { x: f(pp / 10, 1) })} · h ${f(r[k + '_h'])}</span>`;
        return `<div class="fila p-${k}"><div><i class="punto"></i>${t('ki.' + k)}</div><div><div class="escalera reparto">${celdas}</div>${n ? `<div class="escalera-ejes cuentas">${tr.map(c => `<span>${f(c)}</span>`).join('')}</div>` : ''}</div><div class="val">${val}</div></div>`;
      };
      const incluidas = () => `<div class="fila"><div>${t('pf.incl')}</div><div><div class="barra"><i style="width:${Math.min(100, r.pct_incluidas || 0)}%"></i></div></div>
        <div class="val"><b>${f(r.n_obras_incluidas)}</b><span class="sub">${t('pf.incl.sub', { n: f(r.n_obras), p: f(r.pct_incluidas, 1) + PC, t: f(r.n_obras_top1) })} · ${puesto('n_obras_incluidas')}</span></div></div>`;
      const lista = per === 'global' ? suyas : suyas.filter(o => o.corte === per);
      const eds = lista.flatMap(o => (esAutor ? edsObra : propias).get(o.obra_id) || []);
      let extra = '';
      if (!esAutor && lista.length) {
        const u = unicas(lista), fams = new Map(), m = new Map();
        u.forEach(o => fams.set(o.familia, (fams.get(o.familia) || 0) + 1));
        lista.forEach(o => { if (!o.autor_id) return; const x = m.get(o.autor_id) || { id: o.autor_id, nombre: o.autor, n: 0, perfil: o.autor_perfil === 1 }; x.n++; m.set(o.autor_id, x); });
        const top = [...m.values()].sort((a, b) => b.n - a.n).slice(0, 15);
        extra = `<h2 data-ix="temas">${t('pf.temas')}</h2>${barrasH([...fams.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => [esc(tx('fam.' + k, k)), n]), u.length)}
          ${top.length ? `<h2>${t('pf.sus_autores')}</h2>${barrasH(top.map(a => [enlace('autor', a.id, natural(a.nombre), a.perfil), a.n]))}<p class="gris nota-g">${t('pf.autores.nota')}</p>` : ''}`;
      }
      $('#cuerpo').innerHTML = `
        <div class="cifras">${KIS.map(k => cifraPf(k, r[RAW[k]], puesto(RAW[k]), k === 'wp' ? NWP() : null)).join('')}${cifraPf('dl', r.n_isbn, t(r.n_obras === 1 ? 'pf.de_obra1' : 'pf.de_obras', { n: f(r.n_obras) }))}</div>
        <p class="notas-c">${t(esAutor ? 'pf.cifras.nota_aut' : 'pf.cifras.nota_ed', { per: per === 'global' ? t('per.global') : per })}</p>
        <h2 data-ix="retrato">${t('pf.retrato')}</h2><p class="gris">${t('pf.retrato.agente')}</p>
        <div class="retrato retrato-ag">${ejesPf(t('ver.pp'))}${KIS.map(fila).join('')}${incluidas()}</div>
        <h2 data-ix="datos">${t('pf.mas')}</h2>${grupos([
          [t('pf.g.corpus'), '', [dato(t('pf.d.n_obras'), f(r.n_obras)), dato(t('pf.d.n_incl'), `${f(r.n_obras_incluidas)} (${f(r.pct_incluidas, 1)}${PC})`), dato(t('pf.d.n_top1'), f(r.n_obras_top1)),
            dato(t('pf.d.n_isbn'), f(r.n_isbn)), dato(t('pf.d.anios'), `${r.anio_min}–${r.anio_max}`), dato(t('pf.d.pct_trad'), f(r.pct_traducidas, 1) + PC)], true],
          [t('ki.gd'), 'gd', [dato(t('pf.d.gd_total'), vacio(r.gd_valoraciones) ? null : f(r.gd_valoraciones)), dato(t('pf.d.gd_resenas_ag'), vacio(r.gd_resenas) ? null : f(r.gd_resenas)), dato(t('pf.d.gd_media_ag'), vacio(r.gd_media) ? null : f(r.gd_media, 2))]],
          [t('ki.cc'), 'cc', [dato(t('pf.d.cc_total'), vacio(r.cc_prestamos) ? null : f(r.cc_prestamos)), dato(t('pf.d.cc_ej_ag'), vacio(r.cc_ejemplares) ? null : f(r.cc_ejemplares)), dato(t('pf.d.cc_bib_ag'), vacio(r.cc_bibliotecas) ? null : f(r.cc_bibliotecas))]],
          [t('ki.rb'), 'rb', [dato(t('pf.d.rb_centros_ag'), vacio(r.rb_centros) ? null : f(r.rb_centros)), dato(t('pf.d.rb_pct'), f(r.rb_pct_obras, 1) + PC)]],
          [t('ki.wp'), 'wp', [dato(t('pf.d.wp_obras'), r.wp_n_obras_articulo ? f(r.wp_n_obras_articulo) : NWP()),
            esAutor ? dato(t('pf.d.wp_art'), vacio(g.wp_vistas_articulo) ? null : f(g.wp_vistas_articulo)) : '', esAutor ? dato(t('pf.d.wp_art12'), vacio(g.wp_vistas_12m_articulo) ? null : f(g.wp_vistas_12m_articulo)) : '']],
          ['Wikidata', '', [dato(t('pf.d.wd_obras_adapt'), r.wd_obras_adaptadas ? f(r.wd_obras_adaptadas) : null)]],
          ['Open Library', 'ol', [dato(t('pf.d.ol_obras'), r.ol_n_obras ? f(r.ol_n_obras) : null), dato(t('pf.d.ol_rev_ag'), vacio(r.ol_revisiones) ? null : f(r.ol_revisiones)),
            dato(t('pf.d.ol_ia_ag'), r.ol_n_ia ? f(r.ol_n_ia) : null)]],
        ])}
        ${!lista.length ? `<p class="aviso">${t('pf.sin_obras')}</p>` : `<h2 data-ix="obras">${t(esAutor ? 'pf.const.titulo' : 'pf.const.titulo_ed')}</h2><p class="gris">${t(esAutor ? 'pf.const.txt' : 'pf.const.txt_ed')}</p>${constelacion(lista, esAutor ? 'anio' : '_anio_ed')}
          <h2>${t(esAutor ? 'pf.sus_obras' : 'pf.sus_ediciones')}</h2>${esAutor ? tablaObras(lista) : tablaObrasEditorial(lista, propias)}`}
        ${eds.length ? barraLenguas(eds, esAutor ? 'pf.lenguas.nota' : 'pf.lenguas.nota_ed') : ''}
        ${extra}`;
      DESCARGAS.obras = lista.length ? [fich + '_obras.csv', unicas(lista)] : null;
      indice();
    }
    $('#periodos').addEventListener('click', e => { const b = e.target.closest('button[data-per]'); if (b) { per = b.dataset.per; cuerpo(); } });
    const enl = esAutor ? [g.wp_articulo_url && `<a href="${esc(g.wp_articulo_url)}">${t('pf.wp_art')}</a>`, g.viaf_url && `<a href="${esc(g.viaf_url)}">VIAF</a>`, g.wikidata_url && `<a href="${esc(g.wikidata_url)}">Wikidata</a>`]
      : [g.web && `<a href="${esc(g.web)}">${t('pf.web')}</a>`];
    const e2 = enl.filter(Boolean);
    $('#enlaces').innerHTML = `${e2.length ? `<h2 data-ix="enlaces">${t('pf.enlaces')}</h2><p>${e2.join(' · ')}</p>` : ''}${citarDescargar(esAutor ? 'autor' : 'editorial', nombre, fich, filasAg, unicas(suyas))}`;
    cuerpo();
    if (esAutor && g.wp_articulo_url) lazy('serie', serieWP('autor', id));
  }

  // ------------------------------------------------------------------ visualización: mapa de autores y línea del tiempo
  // Proyección Equal Earth: la misma con la que 20_plataforma.py dibuja las siluetas de mapa.json
  const eeProy = (lon, lat) => {
    const a1 = 1.340264, a2 = -0.081106, a3 = 0.000893, a4 = 0.003796, m = Math.sqrt(3) / 2, r = Math.PI / 180;
    const th = Math.asin(m * Math.sin(lat * r)), l = lon * r;
    return [(2 * Math.sqrt(3) * l * Math.cos(th)) / (3 * (a1 + 3 * a2 * th ** 2 + th ** 6 * (7 * a3 + 9 * a4 * th ** 2))), th * (a1 + a2 * th ** 2 + th ** 6 * (a3 + a4 * th ** 2))];
  };
  const EE_ESC = 500 / eeProy(180, 0)[0];
  const proy = (lon, lat) => { const [x, y] = eeProy(lon, lat); return [500 + x * EE_ESC, 250 - y * EE_ESC]; };
  const cajaDe = (lon0, lon1, lat0, lat1) => {     // rectángulo geográfico -> caja de la vista del SVG
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const lo = lon0 + ((lon1 - lon0) * i) / 20, la = lat0 + ((lat1 - lat0) * i) / 20;
      for (const [a, b] of [[lo, lat0], [lo, lat1], [lon0, la], [lon1, la]]) { const [x, y] = proy(a, b); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return [x0, y0, x1 - x0, y1 - y0].map(v => Math.round(v));
  };
  const ZONAS = { europa: [-25, 45, 34, 71], america: [-170, -30, -56, 72] };
  const colorVar = k => getComputedStyle(document.documentElement).getPropertyValue('--c-' + k).trim() || '#000';
  const hash01 = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return ((h >>> 0) % 1000) / 1000; };
  const tip = (html, ev) => {
    const el = $('#vtip'); if (!el) return;
    if (!html) { el.hidden = true; return; }
    el.innerHTML = html; el.hidden = false;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    el.style.left = Math.max(4, x) + 'px'; el.style.top = Math.max(4, y) + 'px';
  };
  // Grupo de botones (como en el ranking): cada grupo subraya su opción activa con su color
  const grupoV = (cls, rot, k, opciones, actual) => `<div class="grupo ${cls}" role="group" aria-label="${esc(rot)}"><span class="rot">${rot}</span><div class="seg">${
    opciones.map(([v, txt, pl]) => `<button data-k="${k}" data-v="${v}"${pl ? ` class="pl p-${pl}${v === actual ? ' activo' : ''}"` : v === actual ? ' class="activo"' : ''}>${txt}</button>`).join('')}</div></div>`;
  const selectV = (k, rot, opciones, actual) => `<label${actual ? ' class="usado"' : ''}><span title="${esc(rot)}">${rot}</span><select data-k="${k}">${
    opciones.map(([v, txt]) => `<option value="${esc(v)}"${String(v) === String(actual) ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select></label>`;

  async function visualizacion() {
    titulo(t('nav.visualizacion'));
    const VISTAS_V = ['mapa', 'tiempo', 'familias', 'medida', 'cruces', 'analisis'], vista = deQ('v', VISTAS_V, 'mapa');
    pon(`<h1>${t('nav.visualizacion')}</h1><p class="entrada">${t('vis.intro')}</p>
      <nav class="pestanas pest-vis">${VISTAS_V.map(v => `<a href="?v=${v}"${v === vista ? ' class="activo"' : ''}>${tx('vis.tab.' + v, t('vis.' + v))}</a>`).join('')}</nav>
      <div id="vis"><p class="cargando">${t('cargando')}</p></div><div class="vtip" id="vtip" hidden></div>`);
    return { mapa: visMapa, tiempo: visTiempo, familias: visFamilias, cruces: visCruces, medida: visMedida, analisis: visAnalisis }[vista]();
  }

  // ---- mapa de autores por país: escenario oscuro, burbujas con el color de cada plataforma, ficha del país y su «huella»
  async function visMapa() {
    const [aut, obras, mapa] = await Promise.all([datos('autores.csv'), datos('obras.csv'), fetch('../datos/mapa.json').then(r => r.json()).catch(() => null)]);
    const todas = unicas(obras), MED = ['autores', 'obras', ...KIS];
    const COL = m => (KIS.includes(m) ? colorVar(m) : '#111');
    const lab = m => (KIS.includes(m) ? PLAT[m] : t('vis.c.' + m));
    const st = { per: deQ('per', PERIODOS, 'global'), med: deQ('med', MED, 'autores'), gen: deQ('gen', ['F', 'M'], ''), zona: deQ('zona', ['mundo', 'europa', 'america'], 'mundo'), sel: Q.get('pais') || '' };
    let selAuto = '';
    const url = () => estadoURL('mapa', { per: st.per, med: st.med, gen: st.gen, zona: st.zona, pais: st.sel }, { per: 'global', med: 'autores', gen: '', zona: 'mundo', pais: selAuto });
    const VB = { mundo: mapa ? mapa.vb : [0, 0, 1000, 500], europa: cajaDe(...ZONAS.europa), america: cajaDe(...ZONAS.america) };
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let vbActual = VB.mundo.slice(), C = null, primera = true;
    const centro = new Map(mapa ? mapa.paises.map(p => [p.c, [p.x, p.y]]) : []);
    // Esfera y retícula de la proyección (cada 30°), para que el mapa flote sobre el negro
    const linea = pts => 'M' + pts.map(([a, b]) => proy(a, b).map(v => v.toFixed(1)).join(' ')).join('L');
    const rango = (a, b, p) => Array.from({ length: Math.round((b - a) / p) + 1 }, (_, i) => a + i * p);
    const esfera = linea([...rango(-90, 90, 3).map(la => [-180, la]), ...rango(-90, 90, 3).reverse().map(la => [180, la])]) + 'Z';
    const reticula = [...rango(-150, 150, 30).map(lo => linea(rango(-90, 90, 5).map(la => [lo, la]))), ...rango(-60, 60, 30).map(la => linea(rango(-180, 180, 5).map(lo => [lo, la])))].join('');
    const caja = $('#vis');
    caja.innerHTML = `<div class="escenario">
        <p class="lede" id="vm-lede"></p>
        <div class="ctl-esc"><div class="vista" id="vm-ctl"></div></div>
        <div class="mapa-esc">${mapa ? `<svg id="mapa" viewBox="${VB.mundo.join(' ')}" role="img" aria-label="${esc(t('vis.mapa'))}"><path class="esfera" d="${esfera}"/><path class="grat" d="${reticula}"/>
          <g id="g-paises">${mapa.paises.map(p => `<path data-c="${p.c}" d="${p.d}"/>`).join('')}</g><g id="g-burbujas"></g><g id="g-etiq"></g></svg>` : `<p class="aviso">${t('vis.sin_mapa')}</p>`}
          <div class="ley-esc" id="vm-ley"></div>${accionesVis()}</div>
        <div id="vm-pais" class="pais-esc"></div>
        <h2 class="h-esc">${t('vis.huella')}</h2><p class="sub-esc">${t('vis.huella.txt')}</p><div class="huella-caja"><div class="huella" id="vm-huella"></div></div>
      </div><div class="notas" id="vm-notas"></div>`;
    function cuentas() {
      const m = Object.fromEntries(MED.map(k => [k, new Map()])), tot = Object.fromEntries(MED.map(k => [k, 0]));
      const suma = (k, c) => { m[k].set(c, (m[k].get(c) || 0) + 1); tot[k]++; };
      aut.forEach(a => { if (a.periodo === st.per && a.n_obras_incluidas > 0 && (!st.gen || a.genero === st.gen) && a.pais) suma('autores', a.pais); });
      const gO = st.gen === 'F' ? 'mujeres' : st.gen === 'M' ? 'hombres' : '';
      todas.forEach(o => {
        if (!o.pais || (st.per !== 'global' && o.corte !== st.per) || (gO && o.genero_obra !== gO)) return;
        suma('obras', o.pais); KIS.forEach(k => { if (o[k + '_top10']) suma(k, o.pais); });
      });
      return { m, tot };
    }
    const orden = k => [...C.m[k].entries()].sort((a, b) => b[1] - a[1]);
    const cuota = (k, c) => (C.tot[k] ? (100 * (C.m[k].get(c) || 0)) / C.tot[k] : 0);
    // Burbujas: se crean una vez por país y se transforman (radio y color) al cambiar de medida, periodo o género
    const circulos = new Map();
    function burbujas() {
      if (!mapa) return;
      const s = vbActual[2] / 1000, mm = C.m[st.med], R = 46 * Math.pow(s, 0.85);
      let mx = 1; mm.forEach(v => { if (v > mx) mx = v; });
      const g = $('#g-burbujas'); g.style.setProperty('--b', COL(st.med));
      if (!circulos.size) {
        [...centro.keys()].sort((a, b) => (C.m.obras.get(b) || 0) - (C.m.obras.get(a) || 0)).forEach(c => {
          const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), [x, y] = centro.get(c);
          el.setAttribute('cx', x); el.setAttribute('cy', y); el.setAttribute('r', 0); el.setAttribute('class', 'bb'); el.dataset.c = c; g.appendChild(el); circulos.set(c, el);
        });
      }
      circulos.forEach((el, c) => { const v = mm.get(c) || 0; el.setAttribute('r', v ? Math.max(1.3 * s, R * Math.sqrt(v / mx)).toFixed(2) : 0); el.classList.toggle('sel', c === st.sel); });
      // Etiquetas de los países con más peso que caben sin pisarse
      const fs = 12.5 * s, puestas = [], x0 = vbActual[0], y0 = vbActual[1], x1 = x0 + vbActual[2], y1 = y0 + vbActual[3];
      let html = '';
      for (const [c, v] of orden(st.med)) {
        if (puestas.length >= (st.zona === 'mundo' ? 10 : 16) || !centro.has(c)) continue;
        const [x, y] = centro.get(c), r = Math.max(1.3 * s, R * Math.sqrt(v / mx));
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const nom = pais(c), w = Math.max(nom.length, f(v).length) * fs * 0.52, dentro = r > fs * 2.6;
        const bx = dentro ? x - w / 2 : x + r + 3 * s, by = dentro ? y - fs : y - fs * 0.9, bw = w, bh = fs * 2.1;
        if (puestas.some(p => bx < p[0] + p[2] && bx + bw > p[0] && by < p[1] + p[3] && by + bh > p[1])) continue;
        puestas.push([bx, by, bw, bh]);
        html += `<text x="${(dentro ? x : bx).toFixed(2)}" y="${(by + fs * 0.85).toFixed(2)}" text-anchor="${dentro ? 'middle' : 'start'}" font-size="${fs.toFixed(2)}" stroke-width="${(3 * s).toFixed(2)}" class="et-m">${esc(nom)}<tspan x="${(dentro ? x : bx).toFixed(2)}" dy="${(fs * 1.05).toFixed(2)}" class="v">${f(v)}</tspan></text>`;
      }
      $('#g-etiq').innerHTML = html;
    }
    function leyenda() {
      if (!mapa) return;
      const svg = $('#mapa'), px = svg.clientWidth / vbActual[2], s = vbActual[2] / 1000, R = 46 * Math.pow(s, 0.85);
      let mx = 1; C.m[st.med].forEach(v => { if (v > mx) mx = v; });
      const vals = [1, 10, 100, 1000, 10000].filter(v => v <= mx).slice(-3), col = COL(st.med);
      $('#vm-ley').innerHTML = `<span>${t('vis.ley.burbuja')} <b style="color:${col}">${esc(t('vis.lc.' + st.med))}</b></span>` + vals.map(v => {
        const r = Math.max(1.5, R * Math.sqrt(v / mx) * px);
        return `<span class="lb"><svg width="${(2 * r + 4).toFixed(0)}" height="${(2 * r + 4).toFixed(0)}"><circle cx="${r + 2}" cy="${r + 2}" r="${r.toFixed(1)}" style="fill:${col};fill-opacity:.35;stroke:${col}"/></svg>${f(v)}</span>`;
      }).join('');
    }
    let tLey; addEventListener('resize', () => { clearTimeout(tLey); tLey = setTimeout(leyenda, 150); });   // la leyenda va en píxeles: se rehace con el ancho
    function vuela(dest) {
      const ini = vbActual.slice(), t0 = performance.now(), dur = quieto ? 0 : 750, svg = $('#mapa');
      svg.classList.add('volando');
      const paso = now => {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        vbActual = ini.map((v, i) => v + (dest[i] - v) * e); svg.setAttribute('viewBox', vbActual.map(v => v.toFixed(2)).join(' ')); burbujas();
        if (k < 1) requestAnimationFrame(paso); else { svg.classList.remove('volando'); leyenda(); }
      };
      requestAnimationFrame(paso);
    }
    function controles() {
      $('#vm-ctl').innerHTML = grupoV('g-med', t('vis.medida'), 'med', MED.map(k => [k, lab(k), KIS.includes(k) ? k : '']), st.med)
        + grupoV('g-per', t('rk.periodo'), 'per', PERIODOS.map(p => [p, p === 'global' ? t('per.global') : p]), st.per)
        + grupoV('g-gen', t('vis.genero'), 'gen', [['', t('vis.g.todos')], ['F', t('vis.g.F')], ['M', t('vis.g.M')]], st.gen)
        + (mapa ? grupoV('g-zona', t('vis.zona'), 'zona', [['mundo', t('vis.z.mundo')], ['europa', t('vis.z.europa')], ['america', t('vis.z.america')]], st.zona) : '');
    }
    function lede() {
      const l = orden(st.med), tot = C.tot[st.med];
      $('#vm-lede').innerHTML = l.length < 2 ? '' : t('vis.lede', { a: `<b>${esc(pais(l[0][0]))}</b>`, b: `<b>${esc(pais(l[1][0]))}</b>`,
        p: `<em style="color:${COL(st.med)}">${f((100 * (l[0][1] + l[1][1])) / tot, 1)}${PC}</em>`, m: esc(t('vis.lm.' + st.med)) });
    }
    function huella() {
      const filas = orden(st.med).slice(0, 16).map(x => x[0]);
      if (st.sel && !filas.includes(st.sel) && C.m[st.med].get(st.sel)) filas.push(st.sel);
      let mx = 1; filas.forEach(c => MED.forEach(k => { mx = Math.max(mx, cuota(k, c)); }));
      $('#vm-huella').innerHTML = `<span class="hh hh0"></span>${MED.map(k => `<span class="hh${k === st.med ? ' act' : ''}" style="--b:${COL(k)}">${esc(lab(k))}</span>`).join('')}` + filas.map(c => {
        const sel = c === st.sel ? ' sel' : '', base = cuota('obras', c);
        return `<button class="hp${sel}" data-pais="${c}">${esc(pais(c))}</button>` + MED.map(k => {
          const p = cuota(k, c), d = 4 + 30 * Math.sqrt(p / mx), r = base && k !== 'obras' && k !== 'autores' ? p / base : null;
          return `<span class="hc${sel}" style="--b:${COL(k)}" title="${esc(t('vis.huella.tip', { p: pais(c), v: f(C.m[k].get(c) || 0), m: lab(k), s: f(p, 1) + PC }))}${r ? ' · ' + esc(t('vis.huella.razon', { r: f(r, 1) })) : ''}"><i style="width:${d.toFixed(1)}px;height:${d.toFixed(1)}px"></i><b>${f(p, 1)}</b></span>`;
        }).join('');
      }).join('');
    }
    function detalle() {
      const el = $('#vm-pais');
      if (!st.sel) { el.innerHTML = `<p class="sub-esc">${t('vis.pais.elige')}</p>`; return; }
      const rows = aut.filter(a => a.periodo === st.per && a.pais === st.sel && a.n_obras_incluidas > 0 && (!st.gen || a.genero === st.gen))
        .sort((a, b) => b.n_obras_incluidas - a.n_obras_incluidas || (b.gd_valoraciones || 0) - (a.gd_valoraciones || 0));
      const url = `rankings.html?tipo=autores&pais=${encodeURIComponent(st.sel)}${st.per !== 'global' ? '&per=' + st.per : ''}${st.gen ? '&gen=' + st.gen : ''}`, mx = rows.length ? rows[0].n_obras_incluidas : 1;
      el.innerHTML = `<div class="pais-cab"><h2 class="pais-nom">${esc(pais(st.sel))}</h2><button class="cerrar" data-k="cerrar" aria-label="${esc(t('vis.cerrar'))}">×</button></div>
        <div class="pais-cifras">${MED.map(k => `<div class="pc${k === st.med ? ' act' : ''}" style="--b:${COL(k)}"><b>${f(C.m[k].get(st.sel) || 0)}</b><span>${esc(t('vis.lc.' + k))}</span><span class="pc-p">${esc(t('vis.del_total', { p: f(cuota(k, st.sel), 1) + PC }))}</span></div>`).join('')}</div>
        ${rows.length ? `<div class="pais-aut"><h3>${t('vis.pais.autores')}</h3><ol>${rows.slice(0, 16).map(a => `<li>${enlace('autor', a.persona_id, natural(a.nombre))}<span class="n">${f(a.n_obras_incluidas)}</span><span class="mb"><i style="width:${((100 * a.n_obras_incluidas) / mx).toFixed(1)}%"></i></span></li>`).join('')}</ol>
          <p><a class="ir" href="${url}">${t('vis.pais.ranking', { n: f(rows.length) })} →</a></p></div>` : `<p class="sub-esc">${t('vis.pais.vacio')}</p>`}`;
    }
    function pinta(nuevo = true) {
      if (nuevo) C = cuentas();
      if (primera && !st.sel) { const l = orden(st.med); st.sel = selAuto = l.length ? l[0][0] : ''; }
      primera = false;
      controles(); lede(); burbujas(); leyenda(); huella(); detalle();
      if (mapa) $('#g-paises').querySelectorAll('path').forEach(p => { p.classList.toggle('con', (C.m[st.med].get(p.dataset.c) || 0) > 0); p.classList.toggle('sel', p.dataset.c === st.sel); });
      $('#vm-notas').innerHTML = `<p>${t('vis.mapa.nota')}</p>`;
      url();
    }
    caja.addEventListener('click', e => {
      if (e.target.closest('[data-acc="png"]')) {
        const sub = [lab(st.med), st.per === 'global' ? t('per.global') : st.per, st.gen ? t('vis.g.' + st.gen) : ''].filter(Boolean).join(' · ');
        return descargaPNG([$('#mapa')], $('#vm-lede').textContent, sub, 'mapa');
      }
      const b = e.target.closest('button[data-k]');
      if (b) {
        if (b.dataset.k === 'cerrar') st.sel = '';
        else if (b.dataset.k === 'zona') { st.zona = b.dataset.v; controles(); url(); return vuela(VB[st.zona]); }
        else st[b.dataset.k] = b.dataset.v;
        pinta(['per', 'gen'].includes(b.dataset.k));
        return;
      }
      const p = e.target.closest('[data-pais], #mapa [data-c]');
      if (p) { st.sel = p.dataset.pais || p.dataset.c; pinta(false); if (p.dataset.pais) $('#vm-pais').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); }
    });
    if (mapa) {
      const svg = $('#mapa');
      svg.addEventListener('mousemove', e => {
        const el = e.target.closest('[data-c]'); if (!el) return tip(null);
        const c = el.dataset.c;
        tip(`<b class="tt">${esc(pais(c))}</b>${MED.map(k => `<span class="tl"><i style="background:${COL(k)}"></i>${esc(lab(k))}: <b>${f(C.m[k].get(c) || 0)}</b> <span class="gris">· ${f(cuota(k, c), 1)}${PC}</span></span>`).join('')}`, e);
      });
      svg.addEventListener('mouseleave', () => tip(null));
      let espera = null;
      window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(leyenda, 200); });
    }
    pinta();
    if (mapa && st.zona !== 'mundo') vuela(VB[st.zona]);   // enlace compartido con Europa o América: el mapa va a esa zona
  }

  // ---- línea del tiempo: obras (cada punto, una obra) o autores (cada fila, un autor con sus obras)
  async function visTiempo() {
    const [obras, aut] = await Promise.all([datos('obras.csv'), datos('autores.csv')]);
    const todas = unicas(obras), A0 = 2001, A1 = 2025, NA = A1 - A0 + 1;
    const TDEF = { modo: 'obras', pl: 'gd', fam: '', anio: null, gen: '', pais: '', n: 50, orden: 'atencion' };
    const anioQ = +Q.get('anio');
    const st = { modo: deQ('modo', ['obras', 'autores'], 'obras'), pl: deQ('pl', KIS, 'gd'), fam: deQ('fam', v => /^[A-Z]{3}$/.test(v), ''), anio: anioQ >= A0 && anioQ <= A1 ? anioQ : null,
      gen: deQ('gen', ['F', 'M'], ''), pais: deQ('pais', v => /^[A-Z]{2}$/.test(v), ''), n: deQ('n', ['25', '50', '100'], 50), orden: deQ('orden', ['atencion', 'primera'], 'atencion') };
    const fams = [...new Set(todas.map(o => o.familia).filter(Boolean))].map(c => [c, tx('fam.' + c, c)]).sort((a, b) => a[1].localeCompare(b[1], LOC));
    const paisesA = [...new Set(aut.filter(a => a.periodo === 'global' && a.pais).map(a => a.pais))].map(c => [c, pais(c)]).sort((a, b) => a[1].localeCompare(b[1], LOC));
    const caja = $('#vis');
    caja.innerHTML = `<div class="escenario"><p class="lede" id="vt-lede"></p>
      <div class="ctl-esc"><div class="vista" id="vt-ctl"></div><div class="filtros" id="vt-fil"></div></div>
      <p class="sub-esc" id="vt-nota"></p>
      <div class="lienzo" id="vt-lienzo"><canvas id="vt-base"></canvas><canvas id="vt-sobre"></canvas></div>
      <div class="franja" id="vt-franja"></div>${accionesVis()}<div id="vt-lista"></div></div>`;
    const geo = { W: 0, H: 0, ml: 64, mr: 12, mt: 22, mb: 26 };
    const bw = () => (geo.W - geo.ml - geo.mr) / NA;
    const xAnio = a => geo.ml + (a - A0) * bw();
    const fuente = getComputedStyle(document.body).fontFamily;
    let pts = [], filas = [], rh = 18, reloj = null, hover = null;
    function lienzo(H) {
      const W = $('#vt-lienzo').clientWidth, dpr = window.devicePixelRatio || 1;
      geo.W = W; geo.H = H; $('#vt-lienzo').style.height = H + 'px';
      return ['#vt-base', '#vt-sobre'].map(s => { const c = $(s); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return x; });
    }
    function ejeAnios(ctx, y, arriba) {
      const b = bw(), paso = b < 22 ? 4 : b < 40 ? 2 : 1;
      ctx.fillStyle = '#666'; ctx.textAlign = 'center'; ctx.textBaseline = arriba ? 'bottom' : 'top';
      for (let a = A0; a <= A1; a++) if ((a - A0) % paso === 0) ctx.fillText(String(a), xAnio(a) + b / 2, y);
    }
    function bandaAnio(ctx) {
      if (!st.anio) return;
      ctx.fillStyle = 'rgba(255,176,0,0.13)'; ctx.fillRect(xAnio(st.anio), geo.mt, bw(), geo.H - geo.mt - geo.mb);
    }
    function controles() {
      $('#vt-ctl').innerHTML = grupoV('g-ver', t('vis.ver'), 'modo', [['obras', t('vis.t.obras')], ['autores', t('vis.t.autores')]], st.modo)
        + grupoV('g-pl', t('vis.plataforma'), 'pl', KIS.map(k => [k, PLAT[k], k]), st.pl);
      const sel = [selectV('fam', t('vis.tema'), [['', t('vis.todos_temas')], ...fams], st.fam)];
      if (st.modo === 'autores') sel.push(selectV('gen', t('vis.genero'), [['', t('vis.g.todos')], ['F', t('vis.g.F')], ['M', t('vis.g.M')]], st.gen),
        selectV('pais', t('vis.pais'), [['', t('vis.todos_paises')], ...paisesA], st.pais),
        selectV('orden', t('vis.orden'), [['atencion', t('vis.o.atencion')], ['primera', t('vis.o.primera')]], st.orden),
        selectV('n', t('vis.numero'), [[25, '25'], [50, '50'], [100, '100']], st.n));
      $('#vt-fil').innerHTML = sel.join('');
      $('#vt-nota').innerHTML = t(st.modo === 'obras' ? 'vis.t.nota.obras' : 'vis.t.nota.autores', { u: esc(t('un.' + st.pl)) });
    }
    // Franja de años: cuántas obras hay cada año; se pulsa para elegir un año (o ▶ para recorrerlos)
    function franja(lista) {
      const n = new Array(NA).fill(0); lista.forEach(o => { if (o.anio >= A0 && o.anio <= A1) n[o.anio - A0]++; });
      const mx = Math.max(1, ...n);
      $('#vt-franja').style.gridTemplateColumns = `${geo.ml}px repeat(${NA}, minmax(0, 1fr)) ${geo.mr}px`;
      $('#vt-franja').innerHTML = `<button class="play" data-k="play" title="${esc(t(reloj ? 'vis.pausa' : 'vis.play'))}" aria-label="${esc(t(reloj ? 'vis.pausa' : 'vis.play'))}">${reloj ? '❚❚' : '▶'}</button>`
        + n.map((v, i) => `<button class="an${st.anio === A0 + i ? ' sel' : ''}" data-anio="${A0 + i}" title="${A0 + i}: ${esc(t('vis.obras_n', { n: f(v) }))}"><i style="height:${Math.max(2, (100 * v) / mx).toFixed(1)}%"></i><span>${String(A0 + i).slice(2)}</span></button>`).join('') + '<span></span>';
    }
    function listaTop(rows) {
      const k = st.pl, campo = RAW[k], sel = st.anio ? rows.filter(o => o.anio === st.anio) : rows;
      // En GD, la misma obra en otra lengua o edición comparte casi el mismo recuento (regla 2 del atlas): se lista una vez
      const top = [];
      for (const o of [...sel].sort((a, b) => b[campo] - a[campo])) {
        if (top.length >= 10) break;
        const tk = s => norm(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
        // mismo autor o mismo título con menos de un 1 % de diferencia; por encima del millón, menos de un 0,5 % basta (ediciones con el autor mal escrito)
        if (k === 'gd' && top.some(x => { const d = Math.abs(x[campo] - o[campo]) / x[campo];
          return (d < 0.01 && ((x.autor_id && x.autor_id === o.autor_id) || tk(x.titulo) === tk(o.titulo))) || (x[campo] >= 1e6 && d < 0.005); })) continue;
        top.push(o);
      }
      $('#vt-lista').innerHTML = `<h2>${esc(t(st.anio ? 'vis.top_anio' : 'vis.top_todo', { a: st.anio, p: PLAT[k] }))}${st.anio ? ` <button class="boton quitar" data-k="todos-anios">${t('vis.todos_anios')}</button>` : ''}</h2>`
        + barrasH(top.map(o => [`${enlace('obra', o.obra_id, o.titulo)} <span class="gris">· ${esc(natural(o.autor))}${st.anio ? '' : ' · ' + o.anio}</span>`, o[campo]]), 0, 'p-' + k);
    }
    function pintaObras() {
      const k = st.pl, campo = RAW[k], col = colorVar(k);
      const rows = todas.filter(o => (!st.fam || o.familia === st.fam) && o.anio >= A0 && o.anio <= A1 && o[campo] > 0);
      geo.ml = 64; geo.mt = 12; geo.mb = 6;       // los años van en la franja de debajo
      const W = $('#vt-lienzo').clientWidth, [ctx] = lienzo(Math.round(Math.max(300, Math.min(460, W * 0.42))));
      let l0 = Infinity, l1 = -Infinity; const lv = rows.map(o => { const l = Math.log10(o[campo]); if (l < l0) l0 = l; if (l > l1) l1 = l; return l; });
      l0 = Math.floor(l0); l1 = Math.max(l0 + 1, Math.ceil(l1));
      const Y = l => geo.H - geo.mb - ((l - l0) / (l1 - l0)) * (geo.H - geo.mb - geo.mt), b = bw();
      pts = rows.map((o, i) => ({ o, v: o[campo], x: xAnio(o.anio) + (0.03 + 0.94 * hash01(o.obra_id)) * b, y: Y(lv[i]) }));   // repartidos por todo el ancho del año, sin calles entre años
      ctx.clearRect(0, 0, geo.W, geo.H); ctx.font = `12px ${fuente}`;
      bandaAnio(ctx);
      ctx.strokeStyle = '#e6e6e6'; ctx.lineWidth = 1; ctx.fillStyle = '#666'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let e = l0; e <= l1; e++) { const y = Math.round(Y(e)) + 0.5; ctx.beginPath(); ctx.moveTo(geo.ml, y); ctx.lineTo(geo.W - geo.mr, y); ctx.stroke(); ctx.fillText(NFC.format(10 ** e), geo.ml - 8, y); }
      ctx.fillStyle = col;
      const rp = rows.length > 8000 ? 1.4 : rows.length > 2000 ? 1.8 : 2.5, al = rows.length > 8000 ? 0.42 : rows.length > 2000 ? 0.55 : 0.8;
      ctx.globalCompositeOperation = 'multiply';  // los puntos se multiplican: donde hay muchas obras, el color se intensifica
      for (const pase of [false, true]) {       // primero los demás años, luego el año elegido (encima y más intenso)
        if (pase && !st.anio) break;
        ctx.globalAlpha = !st.anio ? al : pase ? 0.85 : al / 4;
        ctx.beginPath();
        for (const p of pts) if (!st.anio || (p.o.anio === st.anio) === pase) { ctx.moveTo(p.x + rp, p.y); ctx.arc(p.x, p.y, rp, 0, 6.2832); }
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      const mejor = rows.reduce((a, o) => (!a || o[campo] > a[campo] ? o : a), null);
      $('#vt-lede').innerHTML = mejor ? t('vis.t.lede.obras', { n: `<b>${f(rows.length)}</b>`, p: `<em style="color:${col}">${PLAT[k]}</em>`, t: `<a href="obra.html?id=${encodeURIComponent(mejor.obra_id)}">${esc(mejor.titulo)}</a>`, v: f(mejor[campo]), u: esc(t('un.' + k)) }) : '';
      franja(rows); listaTop(rows);
    }
    function pintaAutores() {
      const k = st.pl, campo = RAW[k], col = colorVar(k);
      let as = aut.filter(a => a.periodo === 'global' && a[campo] > 0 && (!st.gen || a.genero === st.gen) && (!st.pais || a.pais === st.pais) && (!st.fam || a.familia_principal === st.fam))
        .sort((a, b) => b[campo] - a[campo]).slice(0, +st.n);
      const ids = new Set(as.map(a => a.persona_id)), deAutor = new Map(as.map(a => [a.persona_id, []]));
      todas.forEach(o => { if (o.anio >= A0 && o.anio <= A1) String(o.autores_ids || '').split('|').forEach(id => { if (ids.has(id)) deAutor.get(id).push(o); }); });
      const primera = a => Math.min(...deAutor.get(a.persona_id).map(o => o.anio), 9999);
      if (st.orden === 'primera') as.sort((a, b) => primera(a) - primera(b) || b[campo] - a[campo]);
      rh = +st.n > 50 ? 13 : 18;
      const W = $('#vt-lienzo').clientWidth;
      geo.ml = Math.round(Math.min(230, Math.max(130, W * 0.24))); geo.mt = 24; geo.mb = 26;
      const [ctx] = lienzo(geo.mt + as.length * rh + geo.mb + 4), b = bw();
      let vmax = 0; as.forEach(a => deAutor.get(a.persona_id).forEach(o => { if (o[campo] > vmax) vmax = o[campo]; }));
      ctx.clearRect(0, 0, geo.W, geo.H); ctx.font = `${rh > 13 ? 12.5 : 11}px ${fuente}`;
      bandaAnio(ctx);
      ejeAnios(ctx, geo.mt - 6, true); ejeAnios(ctx, geo.H - geo.mb + 6, false);
      ctx.strokeStyle = '#ececec';
      for (let a = A0; a <= A1 + 1; a += 5) { const x = Math.round(xAnio(Math.min(a, A1 + 1))) + 0.5; ctx.beginPath(); ctx.moveTo(x, geo.mt); ctx.lineTo(x, geo.H - geo.mb); ctx.stroke(); }
      filas = as.map((a, i) => {
        const y = geo.mt + i * rh + rh / 2, os = deAutor.get(a.persona_id);
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(0,0,0,0.028)'; ctx.fillRect(0, y - rh / 2, geo.W, rh); }
        let nom = natural(a.nombre); ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        while (nom.length > 3 && ctx.measureText(nom).width > geo.ml - 12) nom = nom.slice(0, -2) + '…';
        ctx.fillText(nom, 0, y);
        const pu = os.map(o => ({ o, v: o[campo], x: xAnio(o.anio) + (0.2 + 0.6 * hash01(o.obra_id)) * b, y, r: o[campo] > 0 ? 2 + (rh > 13 ? 5 : 3.5) * Math.sqrt(o[campo] / vmax) : 1.8 }));
        if (pu.length > 1) { const xs = pu.map(p => p.x); ctx.strokeStyle = '#c4c4c4'; ctx.beginPath(); ctx.moveTo(Math.min(...xs), y + 0.5); ctx.lineTo(Math.max(...xs), y + 0.5); ctx.stroke(); }
        ctx.globalCompositeOperation = 'multiply';
        pu.sort((p, q) => q.r - p.r).forEach(p => {
          ctx.globalAlpha = st.anio && p.o.anio !== st.anio ? 0.18 : 0.85;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
          if (p.v > 0) { ctx.fillStyle = col; ctx.fill(); } else { ctx.strokeStyle = '#999'; ctx.stroke(); }
        });
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        return { a, y, pu };
      });
      franja(as.flatMap(a => deAutor.get(a.persona_id)));
      $('#vt-lede').innerHTML = as.length ? t('vis.t.lede.autores', { n: `<b>${f(as.length)}</b>`, p: `<em style="color:${col}">${PLAT[k]}</em>`, t: `<a href="autor.html?id=${encodeURIComponent(as[0].persona_id)}">${esc(natural(as[0].nombre))}</a>`, v: f(as[0][campo]), u: esc(t('un.' + k)) }) : '';
      $('#vt-lista').innerHTML = as.length ? '' : `<p class="aviso">${t('vis.vacio')}</p>`;
    }
    const pinta = () => { controles(); hover = null; (st.modo === 'obras' ? pintaObras : pintaAutores)(); estadoURL('tiempo', st, TDEF); };
    // Sobre la gráfica: resalta lo que hay bajo el ratón y lo abre al pulsar
    function bajo(e) {
      const r = $('#vt-sobre').getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (st.modo === 'obras') {
        let best = null, d0 = 49;
        for (const p of pts) { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < d0) { d0 = d; best = p; } }
        if (best) return { tipo: 'obra', p: best };
      } else {
        const i = Math.floor((my - geo.mt) / rh), fl = filas[i];
        if (fl) {
          let best = null, d0 = Infinity;
          for (const p of fl.pu) { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d <= (p.r + 3) ** 2 && d < d0) { d0 = d; best = p; } }
          return best ? { tipo: 'obra', p: best, fila: fl } : { tipo: 'autor', fila: fl };
        }
      }
      if (mx >= geo.ml && mx < geo.W - geo.mr && my >= geo.mt && my < geo.H - geo.mb) return { tipo: 'anio', a: A0 + Math.floor((mx - geo.ml) / bw()) };
      return null;
    }
    const sobre = $('#vt-sobre');
    sobre.addEventListener('mousemove', e => {
      const h = bajo(e), ctx = sobre.getContext('2d');
      ctx.clearRect(0, 0, geo.W, geo.H); hover = h;
      if (!h) { sobre.style.cursor = 'default'; return tip(null); }
      if (h.fila) { ctx.fillStyle = 'rgba(0,179,212,0.12)'; ctx.fillRect(0, h.fila.y - rh / 2, geo.W, rh); }
      if (h.tipo === 'obra') {
        const { o, v, x, y } = h.p, rr = h.p.r ? h.p.r + 2 : 5;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
        sobre.style.cursor = 'pointer';
        tip(`<b>${esc(o.titulo)}</b><br>${esc(natural(o.autor))} · ${o.anio}<br>${vacio(v) || !(v > 0) ? NC() : `${f(v)} ${esc(t('un.' + st.pl))}`}`, e);
      } else if (h.tipo === 'autor') {
        const a = h.fila.a, vida = vacio(a.anio_nacimiento) ? '' : ` · ${a.anio_nacimiento}–${vacio(a.anio_muerte) ? '' : a.anio_muerte}`;
        sobre.style.cursor = 'pointer';
        tip(`<b>${esc(natural(a.nombre))}</b><br>${esc(pais(a.pais) || '')}${vida}<br>${f(a[RAW[st.pl]])} ${esc(t('un.' + st.pl))} · ${esc(t('vis.obras_top', { n: f(a.n_obras_incluidas) }))}`, e);
      } else { sobre.style.cursor = 'pointer'; tip(`<b>${h.a}</b><br>${esc(t('vis.pulsa_anio'))}`, e); }
    });
    sobre.addEventListener('mouseleave', () => { sobre.getContext('2d').clearRect(0, 0, geo.W, geo.H); tip(null); });
    sobre.addEventListener('click', e => {
      const h = bajo(e); if (!h) return;
      if (h.tipo === 'obra') location.href = `obra.html?id=${encodeURIComponent(h.p.o.obra_id)}`;
      else if (h.tipo === 'autor') location.href = `autor.html?id=${encodeURIComponent(h.fila.a.persona_id)}`;
      else { para(); st.anio = st.anio === h.a ? null : h.a; pinta(); }
    });
    function para() { if (reloj) { clearInterval(reloj); reloj = null; } }
    caja.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.acc === 'png') return descargaPNG([$('#vt-base')], $('#vt-lede').textContent, $('#vt-nota').textContent, 'linea-del-tiempo');
      if (b.dataset.anio) { para(); st.anio = st.anio === +b.dataset.anio ? null : +b.dataset.anio; return pinta(); }
      if (b.dataset.k === 'play') {
        if (reloj) { para(); return pinta(); }
        st.anio = !st.anio || st.anio >= A1 ? A0 : st.anio + 1;
        reloj = setInterval(() => { if (st.anio >= A1) { para(); } else st.anio++; pinta(); }, 1100);
        return pinta();
      }
      if (b.dataset.k === 'todos-anios') { para(); st.anio = null; return pinta(); }
      if (b.dataset.k) { st[b.dataset.k] = b.dataset.v; return pinta(); }
    });
    caja.addEventListener('change', e => { const s = e.target.closest('select[data-k]'); if (s) { st[s.dataset.k] = s.value; pinta(); } });
    let espera = null;
    window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(pinta, 200); });
    pinta();
  }

  // ---- piezas comunes de las vistas: estado en la dirección (para compartir la vista tal cual), enlace y descarga de la gráfica
  const deQ = (k, ok, def) => { const v = Q.get(k); return v != null && (Array.isArray(ok) ? ok.includes(v) : ok(v)) ? v : def; };
  function estadoURL(v, st, def) {
    const p = new URLSearchParams(); if (v !== 'mapa') p.set('v', v);
    Object.entries(st).forEach(([k, x]) => { if (x !== '' && x != null && String(x) !== String(def[k] ?? '')) p.set(k, x); });
    const q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
    const otra = LANG === 'es' ? 'en' : 'es', a = document.querySelector(`.idioma a[lang="${otra}"]`);
    if (a) a.href = `../${otra}/${PAGE}.html${location.search}`;
  }
  const accionesVis = () => `<p class="acciones vis-acc"><button class="boton" data-acc="enlace">${t('vis.copiar_enlace')}</button><button class="boton" data-acc="png">${t('vis.descargar_png')}</button></p>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-acc="enlace"]'); if (!b) return;
    (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => {
      b.textContent = t('vis.enlace_copiado'); setTimeout(() => { b.textContent = t('vis.copiar_enlace'); }, 2000);
    }).catch(() => {});
  });
  // Descarga en PNG: título (el titular de la vista), una línea de contexto, la gráfica (SVG o canvas) y la fuente con el enlace
  const ESTILOS_SVG = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'opacity', 'font-family', 'font-size',
    'font-weight', 'font-style', 'letter-spacing', 'paint-order', 'stroke-linejoin', 'text-anchor', 'dominant-baseline', 'visibility', 'vector-effect'];
  function svgSuelto(svg) {   // copia del SVG con los estilos calculados en línea, para pintarlo sin la hoja de estilos
    const copia = svg.cloneNode(true), a = [svg, ...svg.querySelectorAll('*')], b = [copia, ...copia.querySelectorAll('*')];
    a.forEach((el, i) => { const cs = getComputedStyle(el); b[i].setAttribute('style', ESTILOS_SVG.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';')); });
    const r = svg.getBoundingClientRect();
    copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copia.setAttribute('width', r.width); copia.setAttribute('height', r.height);
    return new XMLSerializer().serializeToString(copia);
  }
  const cargaImg = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
  function lineasTexto(ctx, s, ancho) {
    const out = []; let l = '';
    String(s || '').split(/\s+/).filter(Boolean).forEach(p => { const n = l ? l + ' ' + p : p; if (l && ctx.measureText(n).width > ancho) { out.push(l); l = p; } else l = n; });
    if (l) out.push(l);
    return out;
  }
  async function descargaPNG(nodos, titulo, sub, nombre, ley = []) {
    nodos = nodos.filter(n => n && n.getBoundingClientRect().width > 0);
    if (!nodos.length) return;
    const rs = nodos.map(n => n.getBoundingClientRect()), x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top));
    const ancho = Math.max(...rs.map(r => r.right)) - x0, alto = Math.max(...rs.map(r => r.bottom)) - y0, M = 28, K = 2;
    const fuente = getComputedStyle(document.body).fontFamily, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    const W = Math.ceil(ancho) + 2 * M;
    ctx.font = `600 24px ${fuente}`; const lt = lineasTexto(ctx, titulo, W - 2 * M);
    ctx.font = `15px ${fuente}`; const ls = lineasTexto(ctx, sub, W - 2 * M);
    // Leyenda de colores (cuadradito + nombre), en filas que no pasen del ancho
    ctx.font = `14px ${fuente}`;
    const filasL = []; let fila = [], xL = 0;
    ley.forEach(([txt, col]) => { const w = 17 + ctx.measureText(txt).width; if (fila.length && xL + w > W - 2 * M) { filasL.push(fila); fila = []; xL = 0; } fila.push([txt, col, xL]); xL += w + 18; });
    if (fila.length) filasL.push(fila);
    const yL = M + lt.length * 30 + (ls.length ? 8 + ls.length * 20 : 0) + (filasL.length ? 10 : 0);
    const yG = yL + filasL.length * 22 + 16, H = Math.ceil(yG + alto + 48);
    cv.width = W * K; cv.height = H * K; ctx.scale(K, K);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.textBaseline = 'top';
    ctx.fillStyle = '#000'; ctx.font = `600 24px ${fuente}`; lt.forEach((l, i) => ctx.fillText(l, M, M + i * 30));
    ctx.fillStyle = '#555'; ctx.font = `15px ${fuente}`; ls.forEach((l, i) => ctx.fillText(l, M, M + lt.length * 30 + 8 + i * 20));
    ctx.font = `14px ${fuente}`;
    filasL.forEach((f, i) => f.forEach(([txt, col, x]) => { ctx.fillStyle = col; ctx.fillRect(M + x, yL + i * 22 + 3, 11, 11); ctx.fillStyle = '#333'; ctx.fillText(txt, M + x + 17, yL + i * 22); }));
    for (let i = 0; i < nodos.length; i++) {
      const n = nodos[i], r = rs[i], x = M + r.left - x0, y = yG + r.top - y0;
      if (n.tagName.toLowerCase() === 'canvas') ctx.drawImage(n, x, y, r.width, r.height);
      else { try { ctx.drawImage(await cargaImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgSuelto(n))), x, y, r.width, r.height); } catch (e) { /* SVG sin pintar */ } }
    }
    ctx.fillStyle = '#666'; ctx.font = `13px ${fuente}`;
    lineasTexto(ctx, t('vis.fuente_png', { url: location.href }), W - 2 * M).slice(0, 2).forEach((l, i) => ctx.fillText(l, M, H - 34 + i * 16));
    cv.toBlob(b => {
      if (!b) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `letralia-top10_${nombre}.png`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  }

  // Paleta categórica (validada para daltonismo; skill dataviz), siempre en el mismo orden: el color sigue a la categoría, nunca al puesto
  const SERIE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const GRIS_OTRAS = '#a3a3a3';
  const FAM_ORDEN = ['FIC', 'INF', 'COM', 'ROM', 'CRI', 'AVT', 'FAN'];   // las siete familias con más obras llevan color propio
  const FAM_TODAS = [...FAM_ORDEN, 'HUM', 'TER', 'CLA', 'PEN', 'OTR'];
  const colorFam = c => (FAM_ORDEN.includes(c) ? SERIE[FAM_ORDEN.indexOf(c)] : GRIS_OTRAS);
  const famCorta = c => tx('famc.' + c, tx('fam.' + c, c));
  const yLista = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${t('vis.y')} ${l[l.length - 1]}`);
  function ticksLin(a, b, n = 5) {
    const bruto = (b - a) / n || 1, p10 = 10 ** Math.floor(Math.log10(bruto)), e = bruto / p10;
    const paso = (e < 1.5 ? 1 : e < 3 ? 2 : e < 7 ? 5 : 10) * p10, out = [];
    for (let v = Math.ceil(a / paso) * paso; v <= b + paso * 1e-9; v += paso) out.push(+v.toFixed(10));
    return out;
  }
  // Curva monotónica (Fritsch-Carlson) por los puntos: suaviza sin inventar máximos ni mínimos entre años
  function curva(p) {
    const n = p.length; if (n < 2) return '';
    const dx = [], m = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    const tg = [m[0]];
    for (let i = 1; i < n - 1; i++) tg[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    tg[n - 1] = m[n - 2];
    let s = '';
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      s += `C${(p[i][0] + h).toFixed(1)},${(p[i][1] + tg[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)},${(p[i + 1][1] - tg[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
    }
    return s;
  }
  const area = (arriba, abajo) => { const b = abajo.slice().reverse(); return `M${arriba[0][0].toFixed(1)},${arriba[0][1].toFixed(1)}${curva(arriba)}L${b[0][0].toFixed(1)},${b[0][1].toFixed(1)}${curva(b)}Z`; };

  // ---- familias temáticas: cuántas obras del top 10 % hay cada año en cada familia, su peso en cada plataforma y sus obras
  async function visFamilias() {
    const obras = unicas(await datos('obras.csv')), A0 = 2001, A1 = 2025, NA = A1 - A0 + 1, MEDF = ['obras', ...KIS];
    const DEF = { med: 'obras', modo: 'separadas', fam: '' };   // al abrir: cada familia por separado
    const st = { med: deQ('med', MEDF, DEF.med), modo: deQ('modo', ['apiladas', 'proporcion', 'separadas'], DEF.modo), fam: deQ('fam', FAM_TODAS, '') };
    const COLM = m => (KIS.includes(m) ? colorVar(m) : '#191919');
    const lab = m => (KIS.includes(m) ? PLAT[m] : t('vis.c.obras'));
    const C = {};
    MEDF.forEach(m => { C[m] = { anio: Object.fromEntries(FAM_TODAS.map(c => [c, new Array(NA).fill(0)])), tot: Object.fromEntries(FAM_TODAS.map(c => [c, 0])), suma: 0 }; });
    obras.forEach(o => {
      if (!FAM_TODAS.includes(o.familia)) return;
      const i = o.anio - A0, suma = m => { C[m].tot[o.familia]++; C[m].suma++; if (i >= 0 && i < NA) C[m].anio[o.familia][i]++; };
      suma('obras'); KIS.forEach(k => { if (o[k + '_top10']) suma(k); });
    });
    const cuota = (m, c) => (C[m].suma ? (100 * C[m].tot[c]) / C[m].suma : 0);
    const caja = $('#vis');
    caja.innerHTML = `<div class="escenario"><p class="lede" id="vf-lede"></p>
      <div class="ctl-esc"><div class="vista" id="vf-ctl"></div></div>
      <p class="sub-esc" id="vf-nota"></p>
      <div class="vf-graf" id="vf-graf"></div><div class="ley-chips" id="vf-ley"></div>${accionesVis()}
      <div id="vf-det" class="pais-esc"></div>
      <h2 class="h-esc">${t('vis.f.huella')}</h2><p class="sub-esc">${t('vis.f.huella.txt')}</p><div class="huella-caja"><div class="huella h5" id="vf-huella"></div></div>
      </div><div class="notas"><p>${t('vis.f.nota_pie')}</p></div>`;
    // Bandas de la gráfica apilada: siete familias con color, la elegida si es de las pequeñas, y el resto sumado en «otras»
    const bandas = () => [...FAM_ORDEN, ...(st.fam && !FAM_ORDEN.includes(st.fam) ? [st.fam] : []), 'otras'];
    const serie = (m, c) => {
      if (c !== 'otras') return C[m].anio[c];
      const resto = FAM_TODAS.filter(x => !bandas().includes(x));
      return Array.from({ length: NA }, (_, i) => resto.reduce((s, x) => s + C[m].anio[x][i], 0));
    };
    const colorBanda = c => (c === 'otras' ? '#d2d2d2' : FAM_ORDEN.includes(c) ? colorFam(c) : '#191919');
    const nomBanda = c => (c === 'otras' ? t('vis.f.otras') : famCorta(c));
    let geo = null;
    function controles() {
      $('#vf-ctl').innerHTML = grupoV('g-med', t('vis.medida'), 'med', MEDF.map(m => [m, lab(m), KIS.includes(m) ? m : '']), st.med)
        + grupoV('g-ver', t('vis.f.ver'), 'modo', [['separadas', t('vis.f.m.separadas')], ['apiladas', t('vis.f.m.apiladas')], ['proporcion', t('vis.f.m.proporcion')]], st.modo);
      $('#vf-nota').textContent = t('vis.f.nota.' + st.modo, { m: KIS.includes(st.med) ? PLAT[st.med] : t('vis.f.alguna') });
    }
    let ledeT = null;
    function lede() {
      // Una sola frase, de una sola plataforma. Si hay varias que contar, se alternan.
      clearInterval(ledeT);
      const num = (k, v) => `<em style="color:${COLM(k)}">${f(v, 1)}${PC}</em>`;
      const puesto = (k, c) => 1 + FAM_TODAS.filter(x => cuota(k, x) > cuota(k, c)).length;
      const ord = n => (LANG === 'es' ? `${n}.ª` : ['', '1st', '2nd', '3rd'][n]);
      const frase = (clave, k, c, extra) => t(clave, Object.assign({ fam: `<b>${esc(famCorta(c))}</b>`, pa: PLAT[k], a: num(k, cuota(k, c)) }, extra));
      let hechos = [];
      if (st.fam) {
        // familia elegida: una frase por cada plataforma en la que está entre las tres primeras
        KIS.map(k => [k, cuota(k, st.fam), puesto(k, st.fam)]).sort((a, b) => b[1] - a[1]).forEach(([k, v, p]) => { if (v > 0 && p <= 3) hechos.push([k, frase(p === 1 ? 'vis.f.lede.lider' : 'vis.f.lede.puesto', k, st.fam, { n: ord(p) })]); });
        if (!hechos.length) { const k = KIS.slice().sort((a, b) => cuota(b, st.fam) - cuota(a, st.fam))[0]; if (cuota(k, st.fam) > 0) hechos.push([k, frase('vis.f.lede.mas', k, st.fam)]); }
      } else {
        // sin familia elegida: en cada plataforma, la familia que más destaca allí frente a las otras tres
        const usadas = new Set();
        KIS.forEach(k => {
          const c = FAM_TODAS.filter(x => cuota(k, x) >= 3 && !usadas.has(x) && KIS.every(o => cuota(o, x) <= cuota(k, x)))       // solo familias cuyo mayor peso está de verdad en esta plataforma
            .map(x => [x, cuota(k, x) / Math.max(0.1, KIS.filter(o => o !== k).reduce((s, o) => s + cuota(o, x), 0) / (KIS.length - 1))]).sort((a, b) => b[1] - a[1])[0];
          if (c && c[1] >= 1.15) { usadas.add(c[0]); hechos.push([k, frase('vis.f.lede.mas', k, c[0])]); }
        });
      }
      hechos = hechos.sort((a, b) => (b[0] === st.med) - (a[0] === st.med)).map(h => h[1]);       // primero, la plataforma que se está mirando
      const caja = $('#vf-lede'); let i = 0;
      const pinta = () => {
        caja.innerHTML = !hechos.length ? '' : hechos[i] + (hechos.length > 1 ? `<span class="lede-puntos">${hechos.map((_, j) => `<button data-lede="${j}"${j === i ? ' class="act"' : ''} aria-label="${j + 1}/${hechos.length}"></button>`).join('')}</span>` : '');
      };
      pinta();
      caja.onclick = e => { const b = e.target.closest('[data-lede]'); if (b) { i = +b.dataset.lede; pinta(); } };
      if (hechos.length > 1 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        ledeT = setInterval(() => {
          if (!document.body.contains(caja)) return clearInterval(ledeT);
          if (caja.matches(':hover')) return;
          caja.classList.add('cambia'); setTimeout(() => { i = (i + 1) % hechos.length; pinta(); caja.classList.remove('cambia'); }, 260);
        }, 6000);
      }
    }
    function grafica() {
      const cont = $('#vf-graf'), W = cont.clientWidth;
      if (st.modo === 'separadas') return multiples(W);
      const estrecho = W < 620, H = estrecho ? 300 : 420, ml = 54, mr = estrecho ? 8 : 16, mt = 12, mb = 30, pw = W - ml - mr, ph = H - mt - mb;
      const xA = i => ml + (pw * i) / (NA - 1), bs = bandas(), series = bs.map(c => serie(st.med, c));
      const totA = Array.from({ length: NA }, (_, i) => series.reduce((s, v) => s + v[i], 0)), prop = st.modo === 'proporcion';
      const tk = prop ? [0, 25, 50, 75, 100] : ticksLin(0, Math.max(1, ...totA), estrecho ? 4 : 5);
      const tope = prop ? 100 : Math.max(Math.max(1, ...totA), tk[tk.length - 1]), yV = v => mt + ph - (ph * v) / tope;
      let eje = tk.map(v => `<line class="vf-grid" x1="${ml}" x2="${ml + pw}" y1="${yV(v).toFixed(1)}" y2="${yV(v).toFixed(1)}"/><text class="vf-ej" x="${ml - 8}" y="${(yV(v) + 4).toFixed(1)}" text-anchor="end">${prop ? f(v) + PC : f(v)}</text>`).join('');
      for (let i = 0; i < NA; i += estrecho ? 8 : 4) eje += `<text class="vf-ej" x="${xA(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${A0 + i}</text>`;
      const acum = new Array(NA).fill(0), puestas = []; let capas = '', etiq = '';
      const vals = series.map(s => s.map((x, i) => (prop ? (totA[i] ? (100 * x) / totA[i] : 0) : x)));
      bs.forEach((c, j) => {
        const v = vals[j], abajo = acum.slice(), arriba = abajo.map((a, i) => a + v[i]);
        arriba.forEach((a, i) => { acum[i] = a; });
        const apagada = st.fam && c !== st.fam;
        capas += `<path class="vf-capa${apagada ? ' apagada' : ''}${c === st.fam ? ' sel' : ''}" data-fam="${c}" d="${area(arriba.map((a, i) => [xA(i), yV(a)]), abajo.map((a, i) => [xA(i), yV(a)]))}" fill="${colorBanda(c)}"/>`;
        // Etiqueta directa donde la banda es más gruesa, solo si el texto cabe entero dentro de ella y no pisa otra etiqueta
        const nom = nomBanda(c), w = nom.length * 6.6 + 4, alto = 15, grosor = i => yV(abajo[i]) - yV(arriba[i]);
        const candidatos = v.map((x, i) => i).filter(i => grosor(i) >= alto + 2).sort((a, b) => grosor(b) - grosor(a));
        for (const i of apagada || w > pw * 0.6 ? [] : candidatos) {
          const xi = Math.min(Math.max(xA(i), ml + w / 2 + 4), ml + pw - w / 2 - 4), yi = (yV(abajo[i]) + yV(arriba[i])) / 2;
          let dentro = true;
          for (let k = 0; k < NA && dentro; k++) {
            const xk = xA(k);
            if (xk >= xi - w / 2 - 6 && xk <= xi + w / 2 + 6) dentro = yV(arriba[k]) <= yi - alto / 2 && yV(abajo[k]) >= yi + alto / 2;
          }
          if (!dentro || puestas.some(([x, y]) => Math.abs(x - xi) < (w + 10) && Math.abs(y - yi) < alto + 2)) continue;
          puestas.push([xi, yi]);
          etiq += `<text class="vf-et" x="${xi.toFixed(1)}" y="${(yi + 4).toFixed(1)}" text-anchor="middle">${esc(nom)}</text>`;
          break;
        }
      });
      cont.innerHTML = `<svg id="vf-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc($('#vf-lede').textContent)}">${eje}<g>${capas}</g><g>${etiq}</g>
        <line id="vf-cruz" class="vf-cruz" x1="0" x2="0" y1="${mt}" y2="${mt + ph}" visibility="hidden"/></svg>`;
      geo = { ml, pw, xA, bs, vals, totA, prop };
    }
    // Por separado: una gráfica pequeña por familia, cada una con su escala y todas con el color de la medida
    function multiples(W) {
      const cols = W < 520 ? 2 : W < 900 ? 3 : 4, gap = 14, cw = (W - gap * (cols - 1)) / cols, ch = 124;
      // con todas las obras, cada familia lleva su color (el de la gráfica apilada); con una plataforma, el de la plataforma
      const colDe = c => (st.med !== 'obras' ? COLM(st.med) : FAM_ORDEN.includes(c) ? colorFam(c) : '#5c5c5c');
      const orden = [...FAM_TODAS].sort((a, b) => C[st.med].tot[b] - C[st.med].tot[a]), H = Math.ceil(orden.length / cols) * (ch + gap) - gap;
      const paneles = orden.map((c, k) => {
        const x = (k % cols) * (cw + gap), y = Math.floor(k / cols) * (ch + gap), s = C[st.med].anio[c], mx = Math.max(1, ...s), col = colDe(c);
        const px = i => 10 + ((cw - 20) * i) / (NA - 1), py = v => ch - 20 - ((ch - 58) * v) / mx;
        const arriba = s.map((v, i) => [px(i), py(v)]), abajo = s.map((v, i) => [px(i), py(0)]);
        let iM = 0; s.forEach((v, i) => { if (v > s[iM]) iM = i; });
        return `<g class="vf-pan${c === st.fam ? ' sel' : ''}" data-fam="${c}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
          <rect class="vf-pan-f" width="${cw.toFixed(1)}" height="${ch}"/>
          <text class="vf-pt" x="10" y="19">${esc(famCorta(c))}</text>
          <text class="vf-pv" x="10" y="35">${esc(t('vis.f.total', { n: f(C[st.med].tot[c]), p: f(cuota(st.med, c), 1) + PC }))}</text>
          <path d="${area(arriba, abajo)}" fill="${col}" fill-opacity="0.22"/><path d="M${arriba[0][0].toFixed(1)},${arriba[0][1].toFixed(1)}${curva(arriba)}" fill="none" stroke="${col}" stroke-width="2"/>
          <circle cx="${px(iM).toFixed(1)}" cy="${py(s[iM]).toFixed(1)}" r="3" fill="${col}"/>
          <text class="vf-pv" x="${px(0).toFixed(1)}" y="${ch - 5}">${A0}</text><text class="vf-pv" x="${px(NA - 1).toFixed(1)}" y="${ch - 5}" text-anchor="end">${A1}</text></g>`;
      }).join('');
      $('#vf-graf').innerHTML = `<svg id="vf-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc($('#vf-nota').textContent)}">${paneles}</svg>`;
      geo = null;
    }
    function leyenda() {
      if (st.modo === 'separadas') { $('#vf-ley').innerHTML = ''; return; }
      const resto = FAM_TODAS.filter(x => !bandas().includes(x)).map(famCorta).join(', ');
      $('#vf-ley').innerHTML = bandas().map(c => (c === 'otras'
        ? `<span class="lc" title="${esc(resto)}"><i style="background:${colorBanda(c)}"></i>${esc(nomBanda(c))}</span>`
        : `<button class="lc${c === st.fam ? ' sel' : ''}" data-fam="${c}"><i style="background:${colorBanda(c)}"></i>${esc(nomBanda(c))}</button>`)).join('');
    }
    function detalle() {
      const el = $('#vf-det');
      if (!st.fam) { el.innerHTML = `<p class="sub-esc">${t('vis.f.elige')}</p>`; return; }
      const c = st.fam, campo = st.med === 'obras' ? 'pct_medio' : RAW[st.med];
      const cand = obras.filter(o => o.familia === c && (st.med === 'obras' || o[st.med + '_top10']) && !vacio(o[campo])).sort((a, b) => b[campo] - a[campo]);
      const top = [];
      for (const o of cand) {   // en GD, la misma obra en otra lengua o edición se lista una vez (como en la línea del tiempo)
        if (top.length >= 16) break;
        if (st.med === 'gd' && top.some(x => { const d = Math.abs(x[campo] - o[campo]) / x[campo]; return (d < 0.01 && x.autor_id && x.autor_id === o.autor_id) || (x[campo] >= 1e6 && d < 0.005); })) continue;
        top.push(o);
      }
      const mx = top.length ? top[0][campo] : 1, url = `rankings.html?tipo=obras&fam=${c}${st.med !== 'obras' ? '&ord=' + st.med : ''}`;
      el.innerHTML = `<div class="pais-cab"><h2 class="pais-nom vf-nom">${esc(tx('fam.' + c, c))}</h2><button class="cerrar" data-k="cerrar" aria-label="${esc(t('vis.cerrar'))}">×</button></div>
        <div class="pais-cifras c5">${MEDF.map(m => `<div class="pc${m === st.med ? ' act' : ''}" style="--b:${COLM(m)}"><b>${f(C[m].tot[c])}</b><span>${esc(t('vis.lc.' + m))}</span><span class="pc-p">${esc(t('vis.del_total', { p: f(cuota(m, c), 1) + PC }))}</span></div>`).join('')}</div>
        ${top.length ? `<div class="pais-aut"><h3>${t(st.med === 'obras' ? 'vis.f.top.obras' : 'vis.f.top.pl', { pl: PLAT[st.med] || '' })}</h3><ol>${top.map(o => `<li>${enlace('obra', o.obra_id, o.titulo)}<span class="n">${st.med === 'obras' ? f(o[campo], 1) : f(o[campo])}</span><span class="mb"><i style="width:${((100 * o[campo]) / mx).toFixed(1)}%"></i></span></li>`).join('')}</ol>
        <p><a class="ir" href="${url}">${t('vis.f.ranking')} →</a></p></div>` : ''}`;
    }
    function huella() {
      const filas = [...FAM_TODAS].sort((a, b) => C.obras.tot[b] - C.obras.tot[a]);
      let mx = 1; filas.forEach(c => MEDF.forEach(m => { mx = Math.max(mx, cuota(m, c)); }));
      $('#vf-huella').innerHTML = `<span class="hh hh0"></span>${MEDF.map(m => `<span class="hh${m === st.med ? ' act' : ''}" style="--b:${COLM(m)}">${esc(lab(m))}</span>`).join('')}` + filas.map(c => {
        const sel = c === st.fam ? ' sel' : '', base = cuota('obras', c);
        return `<button class="hp${sel}" data-fam="${c}"><i class="chip-c" style="background:${colorFam(c)}"></i>${esc(famCorta(c))}</button>` + MEDF.map(m => {
          const p = cuota(m, c), d = 4 + 30 * Math.sqrt(p / mx), r = base && m !== 'obras' ? p / base : null;
          return `<span class="hc${sel}" style="--b:${COLM(m)}" title="${esc(t('vis.huella.tip', { p: famCorta(c), v: f(C[m].tot[c]), m: lab(m), s: f(p, 1) + PC }))}${r ? ' · ' + esc(t('vis.huella.razon', { r: f(r, 1) })) : ''}"><i style="width:${d.toFixed(1)}px;height:${d.toFixed(1)}px"></i><b>${f(p, 1)}</b></span>`;
        }).join('');
      }).join('');
    }
    function pinta() { controles(); lede(); grafica(); leyenda(); detalle(); huella(); estadoURL('familias', st, DEF); }
    caja.addEventListener('click', e => {
      const acc = e.target.closest('[data-acc="png"]');
      if (acc) return descargaPNG([$('#vf-svg')], $('#vf-lede').textContent, $('#vf-nota').textContent, 'familias', st.modo === 'separadas' ? [] : bandas().map(c => [nomBanda(c), colorBanda(c)]));
      const b = e.target.closest('button[data-k]');
      if (b) { if (b.dataset.k === 'cerrar') st.fam = ''; else st[b.dataset.k] = b.dataset.v; return pinta(); }
      const fm = e.target.closest('[data-fam]');
      if (fm && fm.dataset.fam !== 'otras') { st.fam = st.fam === fm.dataset.fam ? '' : fm.dataset.fam; pinta(); if (fm.classList.contains('hp')) $('#vf-det').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    $('#vf-graf').addEventListener('mousemove', e => {
      const svg = $('#vf-svg'); if (!svg) return;
      if (!geo) {   // por separado: ficha del panel
        const g = e.target.closest('[data-fam]'); if (!g) return tip(null);
        const s = C[st.med].anio[g.dataset.fam]; let iM = 0; s.forEach((v, i) => { if (v > s[iM]) iM = i; });
        return tip(`<b class="tt">${esc(tx('fam.' + g.dataset.fam, g.dataset.fam))}</b><span class="tl">${esc(t('vis.f.total', { n: f(C[st.med].tot[g.dataset.fam]), p: f(cuota(st.med, g.dataset.fam), 1) + PC }))}</span><span class="tl">${esc(t('vis.f.pico', { a: A0 + iM, n: f(s[iM]) }))}</span>`, e);
      }
      const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(NA - 1, Math.round(((e.clientX - r.left - geo.ml) / geo.pw) * (NA - 1)))), cruz = $('#vf-cruz');
      cruz.setAttribute('x1', geo.xA(i)); cruz.setAttribute('x2', geo.xA(i)); cruz.setAttribute('visibility', 'visible');
      const filas = geo.bs.map((c, j) => [c, geo.vals[j][i]]).sort((a, b) => b[1] - a[1]);
      tip(`<b class="tt">${A0 + i}</b>${filas.map(([c, v]) => `<span class="tl"${st.fam && c === st.fam ? ' style="font-weight:600"' : ''}><i style="background:${colorBanda(c)}"></i>${esc(nomBanda(c))}: <b>${geo.prop ? f(v, 1) + PC : f(v)}</b></span>`).join('')}${geo.prop ? '' : `<span class="tl gris">${t('vis.f.tip.total')}: ${f(geo.totA[i])}</span>`}`, e);
    });
    $('#vf-graf').addEventListener('mouseleave', () => { tip(null); const c = $('#vf-cruz'); if (c) c.setAttribute('visibility', 'hidden'); });
    let espera = null;
    window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(grafica, 200); });
    pinta();
  }

  // ---- coincidencias: en qué plataformas a la vez está cada obra en el top 10 % (diagrama UpSet: barras por combinación y puntos debajo)
  // ------------------------------------------------------------------ visualización: análisis cultumétrico
  // Ocho fichas desplegables. Cada cifra se calcula aquí con los datos de la plataforma; el comentario la lee con un concepto
  // del libro Cultumetría crítica (citas literales verificadas, con la página de la parte española o inglesa según el idioma).
  async function visAnalisis() {
    const [filas, auts] = await Promise.all([datos('obras.csv'), datos('autores.csv')]);
    const obras = unicas(filas), ag = auts.filter(a => a.periodo === 'global');
    const top = k => obras.filter(o => o[k + '_top10'] === 1);
    const cuota = (rows, pred, base) => { const b = base ? rows.filter(base) : rows; return b.length ? 100 * b.filter(pred).length / b.length : null; };
    const porPl = (pred, base) => Object.fromEntries(KIS.map(k => [k, cuota(top(k), pred, base)]));
    const pc = v => f(v, 1) + PC;
    const fmt = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? pc(v) : v]));
    const y = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (LANG === 'en' ? ' and ' : ' y ') + l[l.length - 1]);
    // cuota del 1 % de obras con más valor bruto en cada plataforma
    const top1 = k => { const v = obras.map(o => o[RAW[k]]).filter(x => !vacio(x) && x > 0).sort((a, b) => b - a), n = Math.max(1, Math.round(v.length / 100));
      const tot = v.reduce((s, x) => s + x, 0); return tot ? 100 * v.slice(0, n).reduce((s, x) => s + x, 0) / tot : null; };

    const ing = porPl(o => o.lengua_original === 'eng');
    const esp = porPl(o => o.pais === 'ES'), usa = porPl(o => o.pais === 'US');
    const muj = porPl(o => o.genero_obra === 'mujeres', o => o.genero_obra === 'mujeres' || o.genero_obra === 'hombres');
    const lat = porPl(o => o.zona === 'LAT'), latAll = cuota(obras, o => o.zona === 'LAT');
    const cuentaLat = new Map(); obras.forEach(o => { if (o.zona === 'LAT' && o.pais) cuentaLat.set(o.pais, (cuentaLat.get(o.pais) || 0) + 1); });
    const paisesLat = [...cuentaLat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => pais(c));
    const conc = Object.fromEntries(KIS.map(k => [k, top1(k)]));
    const tv = [1, 2, 3, 4].map(n => cuota(obras, o => o.transversalidad === n)), las4 = obras.filter(o => o.transversalidad === 4);
    const ej = [...las4].sort((a, b) => (b.gd_valoraciones || 0) - (a.gd_valoraciones || 0)).slice(0, 4).map(o => enlace('obra', o.obra_id, o.titulo));
    const conWp = cuota(obras, o => !!o.wikipedia_url);
    const sne = [...ag].sort((a, b) => (b.gd_valoraciones || 0) - (a.gd_valoraciones || 0)).slice(0, 50).filter(a => vacio(a.wp_vistas));
    const ccTop = top('cc'), enCc = Object.fromEntries(['gd', 'rb', 'wp'].map(k => [k, cuota(ccTop, o => o[k + '_top10'] === 1)]));
    const noTrad = porPl(o => o.es_traduccion === 0);

    const barrasPl = v => KIS.map(k => [PLAT[k], v[k], k]);
    const FICHAS = [
      { n: 1, p: 'gd', cifra: pc(ing.gd), v: fmt(ing), barras: barrasPl(ing), ir: 'rankings.html?tipo=obras&pl=gd' },
      { n: 2, p: 'rb', cifra: pc(esp.rb), v: { ...fmt(esp), usgd: pc(usa.gd), usrb: pc(usa.rb) }, barras: barrasPl(esp), ir: 'visualizacion.html?v=mapa' },
      { n: 3, p: 'wp', cifra: pc(muj.wp), v: fmt(muj), barras: barrasPl(muj), ir: 'rankings.html?tipo=autores&gen=F' },
      { n: 4, p: 'rb', cifra: pc(latAll), v: { ...fmt(lat), all: pc(latAll), paises: y(paisesLat) }, barras: barrasPl(lat), ir: 'rankings.html?tipo=obras&zona=LAT' },
      { n: 5, p: 'gd', cifra: pc(conc.gd), v: fmt(conc), barras: barrasPl(conc), ir: 'rankings.html?tipo=obras&pl=gd' },
      { n: 6, p: '', cifra: f(las4.length), v: { p1: pc(tv[0]), n4: f(las4.length), ej: y(ej) }, barras: tv.map((v, i) => [i ? t('an.6.b', { n: i + 1 }) : t('an.6.b1'), v, '']), ir: 'visualizacion.html?v=cruces' },
      { n: 7, p: 'wp', cifra: pc(conWp), v: { n: f(sne.length), nombres: y(sne.map(a => enlace('autor', a.persona_id, natural(a.nombre)))) }, barras: [[t('an.7.b'), conWp, 'wp']], ir: 'indicadores.html#ind-lim' },
      { n: 8, p: 'cc', cifra: pc(100 - enCc.gd), cap: t('an.8.cap'), barras: ['gd', 'rb', 'wp'].map(k => [PLAT[k], enCc[k], k]), ir: 'rankings.html?tipo=obras&pl=cc',
        v: { gd: pc(enCc.gd), m: pc(cuota(ccTop, o => (o.gd_valoraciones || 0) < 1000)), es: pc(esp.cc), esgd: pc(esp.gd), nt: pc(noTrad.cc), ntgd: pc(noTrad.gd) } },
    ];
    const n2 = i => String(i).padStart(2, '0');
    const barra = ([rot, v, k]) => `<div class="an-b${k ? ' p-' + k : ''}"><span class="an-b-rot">${rot}</span><span class="an-b-pista"><i style="width:${Math.max(0, Math.min(100, v || 0)).toFixed(1)}%"></i></span><span class="an-b-v">${pc(v)}</span></div>`;
    const ficha = F => `<details class="an-ficha" style="--p:${F.p ? `var(--c-${F.p})` : 'var(--tinta)'}">
        <summary><span class="an-cab"><span class="ac-n">${n2(F.n)}</span><span class="an-tag">${t('an.' + F.n + '.tag')}</span><span class="an-mas" aria-hidden="true"></span></span>
          <b class="an-cifra">${F.cifra}</b><span class="an-tit">${t('an.' + F.n + '.tit', F.v)}</span></summary>
        <div class="an-cuerpo">
          <div class="an-barras">${F.cap ? `<p class="an-b-cap">${F.cap}</p>` : ''}${F.barras.map(barra).join('')}</div>
          <div class="an-txt"><p>${t('an.' + F.n + '.txt', F.v)}</p>
            <blockquote class="an-cita"><p>${t('an.' + F.n + '.cita')}</p><cite>${t('an.fuente')}, ${t('an.p')} ${t('an.' + F.n + '.pag')}</cite></blockquote>
            <a class="ir" href="${F.ir}">${t('an.' + F.n + '.ir')} →</a></div>
        </div></details>`;
    $('#vis').innerHTML = `<div class="escenario an">
        <p class="an-intro">${t('an.intro', { libro: `<a href="https://doi.org/10.1515/9783112226995"><i>${t('an.libro')}</i></a>` })}</p>
        <div class="an-fichas">${FICHAS.map(ficha).join('')}</div></div>
      <div class="notas"><p>${t('an.nota')}</p></div>`;
  }

  async function visCruces() {
    const obras = unicas(await datos('obras.csv'));
    const DEF = { per: 'global', fam: '', c: '1111' };
    const st = { per: deQ('per', PERIODOS, DEF.per), fam: deQ('fam', FAM_TODAS, ''), c: deQ('c', v => /^[01]{4}$/.test(v) && v !== '0000', DEF.c) };
    const caja = $('#vis');
    caja.innerHTML = `<div class="escenario"><p class="lede" id="vu-lede"></p>
      <div class="ctl-esc"><div class="vista" id="vu-ctl"></div><div class="filtros" id="vu-fil"></div></div>
      <p class="sub-esc">${t('vis.u.txt')}</p><div class="vu-graf" id="vu-graf"></div>${accionesVis()}
      <div id="vu-lista" class="vu-lista"></div></div><div class="notas"><p>${t('vis.u.nota')}</p></div>`;
    const clave = o => KIS.map(k => (o[k + '_top10'] ? '1' : '0')).join('');
    const nombres = c => KIS.filter((k, j) => c[j] === '1').map(k => PLAT[k]);
    let C = null;
    function cuentas() {
      const m = new Map(), tot = { gd: 0, cc: 0, rb: 0, wp: 0 }; let n = 0;
      obras.forEach(o => {
        if ((st.per !== 'global' && o.corte !== st.per) || (st.fam && o.familia !== st.fam)) return;
        const c = clave(o); if (c === '0000') return;
        n++; m.set(c, (m.get(c) || 0) + 1); KIS.forEach(k => { if (o[k + '_top10']) tot[k]++; });
      });
      return { m, tot, n, combos: [...m.entries()].sort((a, b) => b[1] - a[1]) };
    }
    function controles() {
      $('#vu-ctl').innerHTML = grupoV('g-per', t('rk.periodo'), 'per', PERIODOS.map(p => [p, p === 'global' ? t('per.global') : p]), st.per);
      $('#vu-fil').innerHTML = selectV('fam', t('vis.tema'), [['', t('vis.todos_temas')], ...FAM_TODAS.map(c => [c, tx('fam.' + c, c)])], st.fam);
    }
    function lede() {
      const n4 = C.m.get('1111') || 0, uno = C.combos.filter(([c]) => c.split('1').length === 2).reduce((s, x) => s + x[1], 0);
      $('#vu-lede').innerHTML = C.n ? t('vis.u.lede', { t: f(C.n), n: `<b>${f(n4)}</b>`, p: `<b>${f((100 * uno) / C.n, 1)}${PC}</b>` }) : t('vis.sin_datos');
    }
    function grafica() {
      const cont = $('#vu-graf'), W = cont.clientWidth, estrecho = W < 620, izq = estrecho ? 92 : 230, nb = Math.max(C.combos.length, 1);
      const cw = (W - izq) / nb, bw = Math.min(cw * 0.64, 34), hB = estrecho ? 190 : 250, top = 22, yB = top + hB, fila = 27, yM = yB + 16, H = yM + 4 * fila + 6;
      const mx = Math.max(1, ...C.combos.map(x => x[1])), tk = ticksLin(0, mx, 4), tope = Math.max(mx, tk[tk.length - 1]), yV = v => yB - (hB * v) / tope;
      const ys = KIS.map((k, j) => yM + j * fila + fila / 2);
      let s = tk.map(v => `<line class="vf-grid" x1="${izq}" x2="${W}" y1="${yV(v).toFixed(1)}" y2="${yV(v).toFixed(1)}"/><text class="vf-ej" x="${izq - 8}" y="${(yV(v) + 4).toFixed(1)}" text-anchor="end">${f(v)}</text>`).join('');
      // Filas de la matriz: nombre de la plataforma y, a su izquierda, el tamaño de su top 10 %
      const mxS = Math.max(1, ...KIS.map(k => C.tot[k])), anchoS = estrecho ? 0 : 92;
      KIS.forEach((k, j) => {
        const y = ys[j];
        if (j % 2 === 0) s += `<rect class="vu-zebra" x="0" y="${(y - fila / 2).toFixed(1)}" width="${W}" height="${fila}"/>`;
        s += `<text class="vu-nom" x="${izq - 10}" y="${(y + 4.5).toFixed(1)}" text-anchor="end">${PLAT[k]}</text>`;
        if (anchoS) {
          const w = (anchoS * C.tot[k]) / mxS;
          s += `<rect x="${(anchoS + 8 - w).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="${w.toFixed(1)}" height="10" rx="2" fill="${colorVar(k)}"><title>${esc(PLAT[k])}: ${f(C.tot[k])}</title></rect>`
            + `<text class="vu-set" x="${(anchoS + 4 - w).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end">${NFC.format(C.tot[k])}</text>`;
        }
      });
      if (anchoS) s += `<text class="vu-set" x="${anchoS + 8}" y="${yM - 4}" text-anchor="end">${esc(t('vis.u.set'))}</text>`;
      C.combos.forEach(([c, v], i) => {
        const x0 = izq + i * cw, cx = x0 + cw / 2, h = yB - yV(v), on = KIS.map((k, j) => c[j] === '1'), idx = on.map((b, j) => (b ? j : -1)).filter(j => j >= 0);
        const col = idx.length === 1 ? colorVar(KIS[idx[0]]) : '#191919', r = Math.min(3, bw / 2, h);
        s += `<g class="ub${c === st.c ? ' sel' : ''}" data-c="${c}"><rect class="ub-f" x="${x0.toFixed(1)}" y="${top - 18}" width="${cw.toFixed(1)}" height="${H - top + 18}"/>`
          + `<path d="M${(cx - bw / 2).toFixed(1)},${yB}V${(yB - h + r).toFixed(1)}Q${(cx - bw / 2).toFixed(1)},${(yB - h).toFixed(1)} ${(cx - bw / 2 + r).toFixed(1)},${(yB - h).toFixed(1)}H${(cx + bw / 2 - r).toFixed(1)}Q${(cx + bw / 2).toFixed(1)},${(yB - h).toFixed(1)} ${(cx + bw / 2).toFixed(1)},${(yB - h + r).toFixed(1)}V${yB}Z" fill="${col}"/>`
          + (cw >= 26 || c === st.c ? `<text class="ub-v" x="${cx.toFixed(1)}" y="${(yB - h - 5).toFixed(1)}" text-anchor="middle">${estrecho ? NFC.format(v) : f(v)}</text>` : '');
        if (idx.length > 1) s += `<line class="um-l" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${ys[idx[0]]}" y2="${ys[idx[idx.length - 1]]}"/>`;
        KIS.forEach((k, j) => { s += `<circle cx="${cx.toFixed(1)}" cy="${ys[j]}" r="${on[j] ? 6 : 4}" class="um-p${on[j] ? ' on' : ''}" style="--b:${colorVar(k)}"/>`; });
        s += '</g>';
      });
      s += `<line class="vu-base" x1="${izq}" x2="${W}" y1="${yB}" y2="${yB}"/>`;
      cont.innerHTML = `<svg id="vu-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc($('#vu-lede').textContent)}">${s}</svg>`;
    }
    function lista() {
      const v = C.m.get(st.c) || 0, ns = nombres(st.c);
      const rows = obras.filter(o => clave(o) === st.c && (st.per === 'global' || o.corte === st.per) && (!st.fam || o.familia === st.fam)).sort((a, b) => b.pct_medio - a.pct_medio).slice(0, 30);
      $('#vu-lista').innerHTML = `<h2>${t(st.c === '1111' ? 'vis.u.lista4' : 'vis.u.lista', { n: f(v), pl: yLista(ns) })}</h2>${leyendaCasillas()}
        <ol>${rows.map(o => `<li>${casillas(o)} ${enlace('obra', o.obra_id, o.titulo)} <span class="gris">· ${esc(natural(o.autor))}${o.anio ? ' · ' + o.anio : ''}</span></li>`).join('')}</ol>`;
    }
    function pinta(nuevo = true) {
      if (nuevo) C = cuentas();
      if (!C.m.get(st.c) && C.combos.length) st.c = C.combos[0][0];
      controles(); lede(); grafica(); lista(); estadoURL('cruces', st, DEF);
    }
    caja.addEventListener('click', e => {
      if (e.target.closest('[data-acc="png"]')) return descargaPNG([$('#vu-svg')], $('#vu-lede').textContent, t('vis.u.txt'), 'coincidencias');
      const b = e.target.closest('button[data-k]');
      if (b) { st[b.dataset.k] = b.dataset.v; return pinta(); }
      const g = e.target.closest('.ub');
      if (g) { st.c = g.dataset.c; pinta(false); $('#vu-lista').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    caja.addEventListener('change', e => { const s = e.target.closest('select[data-k]'); if (s) { st[s.dataset.k] = s.value; pinta(); } });
    $('#vu-graf').addEventListener('mousemove', e => {
      const g = e.target.closest('.ub'); if (!g) return tip(null);
      const c = g.dataset.c, v = C.m.get(c) || 0;
      tip(`<b class="tt">${esc(c === '1111' ? t('vis.u.tip4') : t('vis.u.tip', { pl: yLista(nombres(c)) }))}</b><span class="tl">${esc(t('vis.f.total', { n: f(v), p: f((100 * v) / C.n, 1) + PC }))}</span>`, e);
    });
    $('#vu-graf').addEventListener('mouseleave', () => tip(null));
    let espera = null;
    window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(grafica, 200); });
    pinta();
  }

  // ---- gráfico a medida: el usuario elige qué comparar (obras, autores o editoriales) y dos indicadores, uno por eje
  async function visMedida() {
    const ENT = ['obras', 'autores', 'editoriales'];
    const CAT = {
      obras: ['anio', 'transversalidad', 'pct_medio', 'gd_valoraciones', 'gd_resenas', 'gd_media', 'gd_pct', 'cc_prestamos', 'cc_bibliotecas', 'cc_pct',
        'rb_centros', 'rb_pct', 'wp_vistas', 'wp_idiomas', 'wp_pct', 'dl_ediciones', 'dl_editoriales', 'ol_ediciones', 'wd_premios'],
      autores: ['n_obras_incluidas', 'pct_incluidas', 'n_obras', 'n_isbn', 'anio_nacimiento', 'gd_valoraciones', 'gd_media', 'gd_h', 'gd_pp10', 'cc_prestamos', 'cc_bibliotecas', 'cc_h', 'cc_pp10',
        'rb_centros', 'rb_h', 'rb_pp10', 'wp_vistas', 'wp_h', 'wp_pp10', 'wd_premios'],
    };
    CAT.editoriales = CAT.autores.filter(k => k !== 'anio_nacimiento');
    const GRUPOS = ['gen', 'gd', 'cc', 'rb', 'wp', 'dl', 'ol', 'wd'];
    const grupoDe = k => (/^(gd|cc|rb|wp|dl|ol|wd)_/.test(k) ? k.slice(0, 2) : 'gen');
    const nomG = g => (g === 'gen' ? t('vb.g.gen') : g === 'wd' ? 'Wikidata' : PLAT[g]);
    const nomI = k => { const s = k.replace(/^(gd|cc|rb|wp|dl|ol|wd)_/, ''); return t('vb.i.' + (['pct', 'h', 'pp10'].includes(s) ? s : k)); };
    const nomEje = k => (grupoDe(k) === 'gen' ? nomI(k) : `${nomG(grupoDe(k))} · ${nomI(k)}`);
    const COLS = { obras: ['no', 'fam', 'gen', 'zona'], autores: ['no', 'fam', 'gen', 'zona'], editoriales: ['no', 'fam'] };
    const campoCol = c => ({ fam: st.ent === 'obras' ? 'familia' : 'familia_principal', gen: st.ent === 'obras' ? 'genero_obra' : 'genero', zona: 'zona' }[c]);
    const categorias = c => {
      if (c === 'fam') return [...FAM_ORDEN.map(x => [x, famCorta(x), colorFam(x)]), ['*', t('vis.f.otras'), GRIS_OTRAS]];
      if (c === 'gen') return st.ent === 'obras' ? [['mujeres', t('gen.mujeres'), SERIE[0]], ['hombres', t('gen.hombres'), SERIE[1]], ['mixta', t('gen.mixta'), SERIE[2]], ['nc', t('gen.nc'), GRIS_OTRAS]]
        : [['F', t('gen.F'), SERIE[0]], ['M', t('gen.M'), SERIE[1]], ['nc', t('gen.nc'), GRIS_OTRAS]];
      if (c === 'zona') return [...['EUR', 'LAT', 'NAM', 'ASI', 'AFR', 'OCE'].map((z, i) => [z, t('zona.' + z), SERIE[i]]), ['nc', t('gen.nc'), GRIS_OTRAS]];
      return [];
    };
    const catDe = r => { const v = r[campoCol(st.col)] || 'nc'; return st.col === 'fam' ? (FAM_ORDEN.includes(v) ? v : '*') : v; };
    const DEF = { ent: 'obras', x: 'gd_valoraciones', y: 'cc_prestamos', col: 'zona', per: 'global', esc: 'auto', solo: '' };
    const st = { ent: deQ('ent', ENT, DEF.ent) };
    Object.assign(st, { x: deQ('x', CAT[st.ent], DEF.x), y: deQ('y', CAT[st.ent], DEF.y), col: deQ('col', COLS[st.ent], COLS[st.ent].includes(DEF.col) ? DEF.col : 'fam'),
      per: deQ('per', PERIODOS, DEF.per), esc: deQ('esc', ['auto', 'lin', 'log'], DEF.esc), solo: Q.get('solo') || '' });
    const caja = $('#vis');
    caja.innerHTML = `<div class="escenario"><p class="lede" id="vb-lede"></p>
      <div class="ctl-esc"><div class="vista" id="vb-ctl"></div><div class="filtros vb-fil" id="vb-fil"></div></div>
      <div class="lienzo" id="vb-lienzo"><canvas id="vb-base"></canvas><canvas id="vb-sobre"></canvas></div>
      <div class="ley-chips" id="vb-ley"></div><p class="sub-esc" id="vb-nota"></p>${accionesVis()}</div>`;
    let pts = [], geo = null, rejilla = new Map(), rows = [];
    const fmtV = (k, v) => (vacio(v) ? '—' : /^anio/.test(k) ? String(Math.round(v)) : Number.isInteger(v) ? f(v) : f(v, 1));
    const nombre = r => (st.ent === 'obras' ? r.titulo : st.ent === 'autores' ? natural(r.nombre) : r.nombre);
    const ficha = r => (st.ent === 'obras' ? `obra.html?id=${encodeURIComponent(r.obra_id)}`
      : `${st.ent === 'autores' ? 'autor' : 'editorial'}.html?id=${encodeURIComponent(st.ent === 'autores' ? r.persona_id : r.editorial_id)}`);
    async function filas() {
      if (st.ent === 'obras') { const o = unicas(await datos('obras.csv')); return st.per === 'global' ? o : o.filter(r => r.corte === st.per); }
      return (await datos(st.ent + '.csv')).filter(r => r.periodo === st.per && r.n_obras_incluidas > 0);
    }
    const selInd = (k, rot) => `<label class="usado"><span>${rot}</span><select data-k="${k}">${GRUPOS.map(g => {
      const ops = CAT[st.ent].filter(c => grupoDe(c) === g);
      return ops.length ? `<optgroup label="${esc(nomG(g))}">${ops.map(c => `<option value="${c}"${c === st[k] ? ' selected' : ''}>${esc(nomI(c))}</option>`).join('')}</optgroup>` : '';
    }).join('')}</select></label>`;
    function controles() {
      $('#vb-ctl').innerHTML = grupoV('g-ver', t('vis.b.que'), 'ent', ENT.map(e => [e, t('rk.' + e)]), st.ent)
        + grupoV('g-per', t('rk.periodo'), 'per', PERIODOS.map(p => [p, p === 'global' ? t('per.global') : p]), st.per)
        + grupoV('g-esc', t('vis.b.escala'), 'esc', [['auto', t('vis.b.e.auto')], ['lin', t('vis.b.e.lin')], ['log', t('vis.b.e.log')]], st.esc);
      $('#vb-fil').innerHTML = selInd('x', t('vis.b.eje_x')) + `<button class="boton vb-swap" data-k="swap" title="${esc(t('vis.b.swap'))}" aria-label="${esc(t('vis.b.swap'))}">⇄</button>` + selInd('y', t('vis.b.eje_y'))
        + selectV('col', t('vis.b.color'), COLS[st.ent].map(c => [c, t('vis.b.c.' + c)]), st.col);
    }
    // Escala de un eje: logarítmica (log10 de 1 + v, para que el cero quepa) cuando los valores son recuentos muy desiguales
    function escala(vals, k, a0, a1) {
      const min = vals[0], max = vals[vals.length - 1], q = p => vals[Math.min(vals.length - 1, Math.floor(p * (vals.length - 1)))];
      const log = min >= 0 && (st.esc === 'log' || (st.esc === 'auto' && !/(_pct|_pp10|_media|^anio|^pct_|^transv)/.test(k) && q(0.99) > 20 * Math.max(q(0.5), 1)));
      if (log) {
        const g = v => Math.log10(1 + Math.max(0, v)), g1 = g(max) || 1, tk = [0];
        for (let p = 1; p <= max * 1.0001; p *= 10) tk.push(p);
        return { log, pos: v => a0 + ((a1 - a0) * g(v)) / g1, tk, etiq: v => NFC.format(v) };
      }
      const tk = ticksLin(min, max, 5), d0 = Math.min(min, tk[0]), d1 = Math.max(max, tk[tk.length - 1]);
      return { log, pos: v => a0 + ((a1 - a0) * (v - d0)) / (d1 - d0 || 1), tk, etiq: v => (/^anio/.test(k) ? String(v) : Math.abs(v) >= 10000 ? NFC.format(v) : f(v, Number.isInteger(v) ? 0 : 1)) };
    }
    function rangos(v) {
      const idx = v.map((x, i) => i).sort((a, b) => v[a] - v[b]), r = new Array(v.length);
      for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++; for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1; i = j + 1; }
      return r;
    }
    function spearman(xs, ys) {
      const rx = rangos(xs), ry = rangos(ys), n = xs.length, m = (n + 1) / 2; let sxy = 0, sxx = 0, syy = 0;
      for (let i = 0; i < n; i++) { const a = rx[i] - m, b = ry[i] - m; sxy += a * b; sxx += a * a; syy += b * b; }
      return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
    }
    function leyenda(cats, cuenta) {
      if (st.col === 'no') { $('#vb-ley').innerHTML = ''; return; }
      $('#vb-ley').innerHTML = cats.filter(([v]) => cuenta.get(v)).map(([v, l, c]) => `<button class="lc${st.solo === v ? ' sel' : ''}${st.solo && st.solo !== v ? ' off' : ''}" data-solo="${esc(v)}"><i style="background:${c}"></i>${esc(l)} <span class="gris">${f(cuenta.get(v))}</span></button>`).join('')
        + (st.solo ? `<button class="lc todas" data-solo="">${t('vis.b.todas')}</button>` : '');
    }
    async function pinta() {
      rows = await filas();
      controles();
      const cats = categorias(st.col), colDe = new Map(cats.map(([v, , c]) => [v, c])), cuenta = new Map();
      const conDato = rows.filter(r => !vacio(r[st.x]) && !vacio(r[st.y]));
      if (st.col !== 'no') conDato.forEach(r => { const c = catDe(r); cuenta.set(c, (cuenta.get(c) || 0) + 1); });
      if (st.solo && !cuenta.get(st.solo)) st.solo = '';
      leyenda(cats, cuenta);
      const cont = $('#vb-lienzo'), W = cont.clientWidth, estrecho = W < 620, H = Math.round(estrecho ? W * 1.05 : Math.min(600, Math.max(380, W * 0.56)));
      const ml = 62, mr = 16, mt = 30, mb = 46, dpr = window.devicePixelRatio || 1;
      cont.style.height = H + 'px';
      const [ctx, sob] = ['#vb-base', '#vb-sobre'].map(s => { const c = $(s); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return x; });
      sob.clearRect(0, 0, W, H);
      const fuente = getComputedStyle(document.body).fontFamily;
      if (conDato.length < 3) {
        ctx.fillStyle = '#666'; ctx.font = `15px ${fuente}`; ctx.fillText(t('vis.sin_datos'), ml, mt + 30);
        $('#vb-lede').innerHTML = ''; $('#vb-nota').textContent = ''; pts = []; estadoURL('medida', st, DEF); return;
      }
      const xs = conDato.map(r => r[st.x]).sort((a, b) => a - b), ys = conDato.map(r => r[st.y]).sort((a, b) => a - b);
      const ex = escala(xs, st.x, ml, W - mr), ey = escala(ys, st.y, H - mb, mt);
      // Rejilla y ejes (tinta secundaria) antes que los puntos
      ctx.font = `12px ${fuente}`; ctx.lineWidth = 1;
      const lejos = (lista, pos, min) => { let ult = -1e9; return lista.filter(v => { const p = pos(v); if (Math.abs(p - ult) < min) return false; ult = p; return true; }); };
      ctx.strokeStyle = '#ececec'; ctx.fillStyle = '#666';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      lejos(ey.tk, ey.pos, 18).forEach(v => { const y = Math.round(ey.pos(v)) + 0.5; ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(W - mr, y); ctx.stroke(); ctx.fillText(ey.etiq(v), ml - 8, y); });
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      lejos(ex.tk, ex.pos, estrecho ? 46 : 60).forEach(v => { const x = Math.round(ex.pos(v)) + 0.5; ctx.beginPath(); ctx.moveTo(x, mt); ctx.lineTo(x, H - mb); ctx.stroke(); ctx.fillText(ex.etiq(v), x, H - mb + 7); });
      ctx.fillStyle = '#191919'; ctx.font = `600 13px ${fuente}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(`${nomEje(st.x)}${ex.log ? ` (${t('vis.b.log')})` : ''} →`, W - mr, H - 4);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(`↑ ${nomEje(st.y)}${ey.log ? ` (${t('vis.b.log')})` : ''}`, 4, 4);
      // Medianas de cada eje (líneas discontinuas)
      const med = a => a[Math.floor((a.length - 1) / 2)], mxV = ex.pos(med(xs)), myV = ey.pos(med(ys));
      ctx.setLineDash([4, 4]); ctx.strokeStyle = '#b4b4b4';
      ctx.beginPath(); ctx.moveTo(Math.round(mxV) + 0.5, mt); ctx.lineTo(Math.round(mxV) + 0.5, H - mb); ctx.moveTo(ml, Math.round(myV) + 0.5); ctx.lineTo(W - mr, Math.round(myV) + 0.5); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#8a8a8a'; ctx.font = `11px ${fuente}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(t('vis.b.mediana'), Math.round(mxV) + 4, mt + 12);
      // Valores enteros con pocos niveles: un pequeño desplazamiento (siempre el mismo para cada fila) para que no se tapen
      const discreto = (k, v) => Number.isInteger(v[0]) && v.every(Number.isInteger) && v[v.length - 1] - v[0] <= 40;
      const jx = discreto(st.x, xs), jy = discreto(st.y, ys), idDe = r => String(r.obra_id || r.persona_id || r.editorial_id || nombre(r));
      const n = conDato.length, rP = n > 15000 ? 1.6 : n > 4000 ? 2.1 : n > 800 ? 2.8 : 3.6, al = n > 15000 ? 0.45 : n > 4000 ? 0.55 : 0.75;
      pts = conDato.map(r => {
        const h = hash01(idDe(r)), h2 = hash01(idDe(r) + '·');
        const x = ex.pos(r[st.x]) + (jx ? (ex.pos(r[st.x] + 0.33) - ex.pos(r[st.x])) * (2 * h - 1) : 0);
        const y = ey.pos(r[st.y]) + (jy ? (ey.pos(r[st.y] + 0.33) - ey.pos(r[st.y])) * (2 * h2 - 1) : 0);
        const cat = st.col === 'no' ? '' : catDe(r);
        return { r, x, y, cat, col: st.col === 'no' ? '#191919' : colDe.get(cat) || GRIS_OTRAS };
      });
      // Primero las categorías grandes y lo gris; encima, las pequeñas
      const tam = c => cuenta.get(c) || 0;
      pts.sort((a, b) => (b.col === GRIS_OTRAS) - (a.col === GRIS_OTRAS) || tam(b.cat) - tam(a.cat));
      for (const p of pts) {
        const fuera = st.solo && p.cat !== st.solo;
        ctx.globalAlpha = fuera ? 0.07 : al; ctx.fillStyle = fuera ? '#9a9a9a' : p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, rP, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Rótulos de los casos extremos: los primeros por cada eje y por los dos a la vez, sin pisarse
      const vis = st.solo ? pts.filter(p => p.cat === st.solo) : pts;
      const porX = [...vis].sort((a, b) => b.r[st.x] - a.r[st.x]), porY = [...vis].sort((a, b) => b.r[st.y] - a.r[st.y]);
      const rk = new Map(); porX.forEach((p, i) => rk.set(p, i)); porY.forEach((p, i) => rk.set(p, Math.max(rk.get(p), i)));
      const ambos = [...vis].sort((a, b) => rk.get(a) - rk.get(b));
      const cand = [...new Set([...porX.slice(0, 3), ...porY.slice(0, 3), ...ambos.slice(0, 3)])], puestas = [];
      ctx.font = `12.5px ${fuente}`; ctx.textBaseline = 'middle';
      cand.forEach(p => {
        let txt = nombre(p.r); if (txt.length > 30) txt = txt.slice(0, 29) + '…';
        const w = ctx.measureText(txt).width, izq = p.x + 8 + w > W - mr, bx = izq ? p.x - 8 - w : p.x + 8, by = p.y - 8;
        if (bx < ml || by < mt - 4 || puestas.some(q => bx < q[0] + q[2] && bx + w > q[0] && by < q[1] + 16 && by + 16 > q[1])) return;
        puestas.push([bx, by, w]);
        ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; ctx.textAlign = 'left';
        ctx.strokeText(txt, bx, p.y); ctx.fillStyle = '#191919'; ctx.fillText(txt, bx, p.y);
        ctx.beginPath(); ctx.arc(p.x, p.y, rP + 2, 0, 6.2832); ctx.lineWidth = 1.5; ctx.strokeStyle = '#191919'; ctx.stroke();
      });
      // Índice espacial para encontrar el punto bajo el ratón
      rejilla = new Map();
      pts.forEach((p, i) => { const k = `${Math.floor(p.x / 12)}:${Math.floor(p.y / 12)}`; if (!rejilla.has(k)) rejilla.set(k, []); rejilla.get(k).push(i); });
      geo = { W, H, rP };
      // Titular: relación de rangos (Spearman) entre los dos indicadores
      const rho = spearman(conDato.map(r => r[st.x]), conDato.map(r => r[st.y])), ar = Math.abs(rho);
      const fuerza = ar < 0.1 ? '' : ar < 0.3 ? 'debil' : ar < 0.5 ? 'moderada' : ar < 0.7 ? 'fuerte' : 'muy_fuerte';
      $('#vb-lede').innerHTML = t(fuerza ? 'vis.b.lede' : 'vis.b.lede0', { n: `<b>${f(n)}</b>`, ent: t('vis.b.ent.' + st.ent), x: `<b>${esc(nomEje(st.x))}</b>`, y: `<b>${esc(nomEje(st.y))}</b>`,
        fuerza: fuerza ? `<b>${t('vis.b.f.' + fuerza)}</b>` : '', signo: t(rho > 0 ? 'vis.b.pos' : 'vis.b.neg'), r: f(rho, 2) });
      $('#vb-nota').textContent = t('vis.b.nota', { uno: t('vis.b.uno.' + st.ent), fuera: f(rows.length - n) }) + (jx || jy ? t('vis.b.jitter') : '') + (st.col !== 'no' ? ' ' + t('vis.b.solo') : '');
      estadoURL('medida', st, DEF);
    }
    function bajo(e) {
      const r = $('#vb-sobre').getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, cx = Math.floor(mx / 12), cy = Math.floor(my / 12);
      let mejor = null, d0 = 81;
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) (rejilla.get(`${i}:${j}`) || []).forEach(k => {
        const p = pts[k]; if (st.solo && p.cat !== st.solo) return;
        const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < d0) { d0 = d; mejor = p; }
      });
      return mejor;
    }
    const sobre = $('#vb-sobre');
    sobre.addEventListener('mousemove', e => {
      const p = bajo(e), ctx = sobre.getContext('2d');
      ctx.clearRect(0, 0, geo ? geo.W : 0, geo ? geo.H : 0);
      if (!p) { sobre.style.cursor = 'default'; return tip(null); }
      ctx.beginPath(); ctx.arc(p.x, p.y, geo.rP + 3, 0, 6.2832); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
      sobre.style.cursor = 'pointer';
      const r = p.r, sub = st.ent === 'obras' ? `${esc(natural(r.autor))}${r.anio ? ' · ' + r.anio : ''}` : st.ent === 'autores' ? esc(pais(r.pais) || '') : '';
      const cat = st.col === 'no' ? '' : (categorias(st.col).find(([v]) => v === p.cat) || [, ''])[1];
      tip(`<b class="tt">${esc(nombre(r))}</b>${sub ? `<span class="tl gris">${sub}</span>` : ''}<span class="tl">${esc(nomEje(st.x))}: <b>${fmtV(st.x, r[st.x])}</b></span><span class="tl">${esc(nomEje(st.y))}: <b>${fmtV(st.y, r[st.y])}</b></span>${cat ? `<span class="tl"><i style="background:${p.col}"></i>${esc(cat)}</span>` : ''}`, e);
    });
    sobre.addEventListener('mouseleave', () => { sobre.getContext('2d').clearRect(0, 0, geo ? geo.W : 0, geo ? geo.H : 0); tip(null); });
    sobre.addEventListener('click', e => { const p = bajo(e); if (p) location.href = ficha(p.r); });
    caja.addEventListener('click', e => {
      if (e.target.closest('[data-acc="png"]')) {
        const cats = categorias(st.col), sub = [t('rk.' + st.ent), st.per === 'global' ? t('per.global') : st.per, st.col !== 'no' ? `${t('vis.b.color')}: ${t('vis.b.c.' + st.col)}` : ''].filter(Boolean).join(' · ');
        const ley = st.col === 'no' ? [] : cats.filter(([v]) => pts.some(p => p.cat === v) && (!st.solo || v === st.solo)).map(([, l, c]) => [l, c]);
        return descargaPNG([$('#vb-base')], $('#vb-lede').textContent, sub, 'grafico-a-medida', ley);
      }
      const s = e.target.closest('button[data-solo]');
      if (s) { st.solo = st.solo === s.dataset.solo ? '' : s.dataset.solo; return pinta(); }
      const b = e.target.closest('button[data-k]'); if (!b) return;
      if (b.dataset.k === 'swap') { [st.x, st.y] = [st.y, st.x]; return pinta(); }
      st[b.dataset.k] = b.dataset.v;
      if (b.dataset.k === 'ent') {
        if (!CAT[st.ent].includes(st.x)) st.x = DEF.x;
        if (!CAT[st.ent].includes(st.y)) st.y = DEF.y;
        if (!COLS[st.ent].includes(st.col)) st.col = 'fam';
        st.solo = '';
      }
      if (b.dataset.k === 'col') st.solo = '';
      pinta();
    });
    caja.addEventListener('change', e => { const s = e.target.closest('select[data-k]'); if (s) { st[s.dataset.k] = s.value; if (s.dataset.k === 'col') st.solo = ''; pinta(); } });
    let espera = null;
    window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(pinta, 200); });
    pinta();
  }

  // ------------------------------------------------------------------ páginas de texto
  // ------------------------------------------------------------------ indicadores: qué mide cada cifra, con un ejemplo real
  const EJEMPLO_IND = 'O6e06a238b6aa';   // «Los pacientes del doctor García» (Almudena Grandes, 2017): top 10 % en GD, CCBIP y REBIUN, no en Wikipedia
  // Glifos de los indicadores derivados: dibujos pequeños, en tinta, que enseñan cómo se lee cada uno
  function glifoInd(k) {
    const A = 12, B = 188, X = v => (A + (B - A) * v).toFixed(1);
    const tx = (x, y, s, a = 'middle', c = '#666', w = 400) => `<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}" font-size="11" font-weight="${w}">${s}</text>`;
    const pista = `<rect x="${A}" y="27" width="${B - A}" height="8" rx="4" fill="#e8e8e8"/>`;
    let s = '';
    if (k === 'ilnc') {
      s = `<line x1="${A}" x2="${B}" y1="31" y2="31" stroke="#9a9a9a"/>` + [0, 1, 2, 3].map(v => `<line x1="${X(v / 3)}" x2="${X(v / 3)}" y1="27" y2="35" stroke="#9a9a9a"/>${tx(X(v / 3), 52, v)}`).join('')
        + `<line x1="${X(1 / 3)}" x2="${X(1 / 3)}" y1="9" y2="31" stroke="#191919" stroke-dasharray="3 3"/>${tx(+X(1 / 3) - 5, 13, t('ind.g.media'), 'end', '#191919')}`
        + `<circle cx="${X(2 / 3)}" cy="31" r="6" fill="#191919" stroke="#fff" stroke-width="2"/>${tx(X(2 / 3), 18, '× 2', 'middle', '#191919', 600)}`;
    } else if (k === 'pct') {
      s = pista + `<rect x="${A}" y="27" width="${(B - A) * 0.75}" height="8" rx="4" fill="#cfcfcf"/>` + [[0, '0'], [0.5, '50'], [1, '100']].map(([v, l]) => tx(X(v), 52, l)).join('')
        + `<circle cx="${X(0.75)}" cy="31" r="7" fill="#191919" stroke="#fff" stroke-width="2"/>${tx(X(0.75), 16, 'P75', 'middle', '#191919', 600)}`;
    } else if (k === 'top') {
      s = pista + `<rect x="${X(0.9)}" y="27" width="${(B - A) * 0.1}" height="8" fill="#9a9a9a"/><rect x="${X(0.99)}" y="27" width="${(B - A) * 0.01 + 1}" height="8" fill="#191919"/>`
        + tx(A, 52, '0', 'start') + tx(X(0.9), 52, 'P90') + tx(B, 16, t('ind.g.top10'), 'end', '#191919', 600)
        + `<line x1="${X(0.9)}" x2="${X(0.9)}" y1="21" y2="27" stroke="#9a9a9a"/>`;
    } else if (k === 'h') {
      const v = [8, 7, 5, 4, 3, 2, 1, 1], u = 4.6, y0 = 50;
      s = v.map((x, i) => `<rect x="${A + 4 + i * 19}" y="${y0 - x * u}" width="14" height="${x * u}" rx="2" fill="${i < 4 ? '#191919' : '#cfcfcf'}"/>`).join('')
        + `<line x1="${A}" x2="${A + 4 + 4 * 19 - 3}" y1="${y0 - 4 * u}" y2="${y0 - 4 * u}" stroke="#9a9a9a" stroke-dasharray="3 3"/>`
        + `<line x1="${A}" x2="${B - 22}" y1="${y0 + 0.5}" y2="${y0 + 0.5}" stroke="#9a9a9a"/>` + tx(B, 22, 'h = 4', 'end', '#191919', 600);
    } else if (k === 'pp') {
      s = pista + `<rect x="${A}" y="27" width="${(B - A) * 0.34}" height="8" rx="4" fill="#191919"/>`
        + `<line x1="${X(0.1)}" x2="${X(0.1)}" y1="18" y2="42" stroke="#191919" stroke-dasharray="3 3"/>` + tx(+X(0.1) + 4, 14, t('ind.g.esperado'), 'start')
        + tx(X(0.34), 52, '34 %') + tx(B, 52, '100 %', 'end');
    } else if (k === 'transv') {
      return `<span class="glifo glifo-cs">${KIS.map((p, i) => `<i class="cs p-${p}${i < 3 ? ' on' : ''}" aria-hidden="true">${INICIAL[p]}</i>`).join('')}<b>= 3</b></span>`;
    }
    return `<svg class="glifo" viewBox="0 0 200 58" role="img" aria-hidden="true">${s}</svg>`;
  }

  async function indicadores() {
    titulo(t('nav.indicadores'));
    const [r, obras] = await Promise.all([resumen(), datos('obras.csv')]);
    const todas = unicas(obras), L = LANG, RAWK = { ...RAW, dl: 'dl_ediciones' };
    const nomKI = k => t('ki.' + k).replace(/\s*\([^)]*\)\s*$/, '');
    const SECC = ['flujo', 'ki', 'ej', 'der', 'cat', 'per', 'inc', 'lim'];
    const h2 = (k, txt) => `<h2 id="ind-${k}"><span class="ac-n">${String(SECC.indexOf(k) + 1).padStart(2, '0')}</span>${txt}</h2>`;

    // 0. Del dato a la plataforma: un embudo en el que el ancho de cada franja es proporcional a su cifra (base: los ISBN del corpus)
    const PL = r.plataformas || {}, base = r.corpus.isbn, an = v => Math.max(1.5, (100 * (v || 0)) / base);
    const wO = an(r.corpus.obras), wT = an(r.obras_grafo), wF = an(r.obras);
    const FUENTES = [['dl', 'DILVE'], ['gd', 'Goodreads'], ['cc', 'CCBIP'], ['rb', 'REBIUN'], ['wp', t('ind.fl.wp_obras')], ['wp', t('ind.fl.wp_aut')],
      ['ol', 'Open Library'], ['', 'Wikidata'], ['', 'VIAF'], ['', 'OpenAlex'], ['', t('ind.fl.webs')], ['', 'Common Crawl']];
    const paso = (cls, g, txt) => `<div class="fl-g ${cls}" aria-hidden="true">${g}</div><div class="fl-t ${cls}">${txt}</div>`;
    const etapa = (w, cls, tit) => `<i class="fl-b${cls}" style="width:${w.toFixed(2)}%" title="${esc(tit)}"></i><i class="fl-cuerpo" style="width:${w.toFixed(2)}%"></i>`;
    const cono = (a, b) => `<i class="fl-cono" style="clip-path:polygon(${(50 - a / 2).toFixed(2)}% 0,${(50 + a / 2).toFixed(2)}% 0,${(50 + b / 2).toFixed(2)}% 100%,${(50 - b / 2).toFixed(2)}% 100%)"></i>`;
    const cifraF = (v, k, d) => `<p class="fl-n"><b>${f(v)}</b> ${t(k)}</p>${d ? `<p class="fl-d">${d}</p>` : ''}`;
    const flujo = `<div class="flujo">
      ${paso('fl-etapa', `<span class="fl-fuentes">${FUENTES.map(([k, n]) => `<span class="p-${k || 'gris'}" title="${esc(n)}"><b></b><s></s></span>`).join('')}</span>`,
        `<p class="fl-n"><b>12</b> ${t('ind.fl.fuentes')}</p><p class="fl-d">${t('ind.fl.fuentes.txt')}</p>`)}
      ${paso('fl-etapa', etapa(100, '', `${f(base)} ${t('ind.fl.isbn')}`), cifraF(base, 'ind.fl.isbn', t('ind.fl.isbn.txt')))}
      ${paso('fl-proc', cono(100, wO), `<p class="fl-p">${t('ind.fl.p.obras')}</p>`)}
      ${paso('fl-etapa', etapa(wO, '', `${f(r.corpus.obras)} ${t('ind.fl.obras')}`), cifraF(r.corpus.obras, 'ind.fl.obras', t('ind.fl.obras.txt')))}
      ${paso('fl-proc', cono(wO, wO), `<p class="fl-p">${t('ind.fl.p.medir')}</p>`)}
      ${paso('fl-etapa fl-medida', `<span class="fl-hilos">${KIS.map(k => `<i class="p-${k}" style="width:${an((PL[k] || {}).con_dato).toFixed(2)}%" title="${PLAT[k]}: ${f((PL[k] || {}).con_dato)}"></i>`).join('')}</span><i class="fl-cuerpo" style="width:${wO.toFixed(2)}%"></i>`,
        `<p class="fl-n">${t('ind.fl.medida')}</p><p class="fl-d fl-pl">${KIS.map(k => `<span class="p-${k}"><i class="punto"></i>${PLAT[k]} <b>${f((PL[k] || {}).con_dato)}</b></span>`).join('')}</p>`)}
      ${paso('fl-proc', cono(wO, wT), `<p class="fl-p">${t('ind.fl.p.top')}</p>`)}
      ${paso('fl-etapa', etapa(wT, ' fl-sel', `${f(r.obras_grafo)} ${t('ind.fl.top')}`), cifraF(r.obras_grafo, 'ind.fl.top', t('ind.fl.top.txt', { p: f((100 * r.obras_grafo) / r.corpus.obras, 1) + PC })))}
      ${paso('fl-proc', cono(wT, wF), `<p class="fl-p">${t('ind.fl.p.fin')}</p>`)}
      ${paso('fl-etapa fl-fin', `<i class="fl-b fl-rosa" style="width:${wF.toFixed(2)}%" title="Letralia TOP10"></i>`,
        `<p class="fl-n fl-marca">Letralia <b class="top10">TOP10</b></p><p class="fl-d">${t('ind.fl.fin.txt', { o: `<b>${f(r.obras)}</b>`, a: `<b>${f(r.autores)}</b>`, e: `<b>${f(r.editoriales)}</b>`, d: `<b>${f(r.ediciones)}</b>` })}</p>`)}
    </div>`;

    // 1. Los cinco indicadores clave, en fichas con sus cifras en la plataforma
    const mediana = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
    const fichaKI = (k, i) => {
      const c = RAWK[k], con = todas.filter(o => o[c] > 0), top = k === 'dl' ? [] : con.filter(o => o[k + '_top10']);
      const cifras = k === 'dl'
        ? [[f(con.length), t('ind.ki.con')], [f(con.reduce((s, o) => s + o[c], 0) / (con.length || 1), 1), t('ind.ki.media')], [f(Math.max(...con.map(o => o[c]))), t('ind.ki.max_ed')]]
        : [[f(con.length), t('ind.ki.con')], [f(top.length), t('ind.ki.top')], [f(mediana(top.map(o => o[c]))), t('ind.ki.med', { u: t('un.' + k) })]];
      return `<article class="ki-ficha" style="--p:var(--c-${k})">
        <p class="ki-n">KI ${i + 1}</p><h3>${esc(nomKI(k))}</h3><p class="ki-pl"><i class="punto"></i>${PLAT[k] || 'DILVE'}</p>
        <p class="ki-que">${t('ind.ki.' + k)}</p>
        <dl class="ki-cifras">${cifras.map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <p class="ki-inc ${i < 4 ? 'si' : 'no'}">${t(i < 4 ? 'ind.ki.incl' : 'ind.ki.no')}</p>
        <a class="ir" href="rankings.html?tipo=obras${k === 'dl' ? '&ord=dl' : '&pl=' + k}">${t('ind.ki.ir', { pl: PLAT[k] || 'DILVE' })} →</a></article>`;
    };

    // 2. Un ejemplo real, plataforma por plataforma: valor bruto, ILNC, percentil y top 10 %
    const ej = todas.find(o => o.obra_id === EJEMPLO_IND) || todas.find(o => r.top_obras && r.top_obras[0] && o.obra_id === r.top_obras[0].obra_id);
    const filaEj = k => {
      const v = ej[RAW[k]], p = ej[k + '_pct'], il = ej[k + '_ilnc'], hay = !vacio(v) && !vacio(p);
      const top = ej[k + '_top1'] ? t('ind.ej.top1') : ej[k + '_top10'] ? t('ind.g.top10') : t('ind.ej.no');
      return `<div class="ej-fila" style="--p:var(--c-${k})">
        <span class="ej-pl"><i class="punto"></i>${PLAT[k]}</span>
        <span class="ej-v">${hay ? `<b>${f(v)}</b> ${t('un.' + k)}` : `<span class="gris">${t('ind.ej.sin')}</span>`}</span>
        <span class="ej-i">${hay && !vacio(il) ? `<b>${f(il, 1)}</b> <span class="gris">${t('ind.ej.veces')}</span>` : ''}</span>
        <span class="ej-p">${hay ? `<span class="tira"><i class="z"></i><i class="m" style="left:${Math.max(0, Math.min(100, p))}%"></i></span><b>P${f(p, 1)}</b>` : ''}</span>
        <span class="ej-t${ej[k + '_top10'] ? ' si' : ''}">${hay ? top : ''}</span></div>`;
    };
    // Una frase que enseña que el ILNC y el percentil no dicen lo mismo, con el caso que tenga el ejemplo
    const contraste = () => {
      const il = k => ej[k + '_ilnc'], bajo = KIS.find(k => ej[k + '_top10'] && !vacio(il(k)) && il(k) < 1), alto = KIS.find(k => !ej[k + '_top10'] && !vacio(il(k)) && il(k) > 1);
      return bajo ? t('ind.ej.bajo', { pl: PLAT[bajo], x: f(il(bajo), 1) }) : alto ? t('ind.ej.alto', { pl: PLAT[alto], x: f(il(alto), 1) }) : '';
    };
    const ejemplo = ej ? `<div class="ej">
        <p class="ej-txt">${t('ind.ej.txt', { obra: enlace('obra', ej.obra_id, ej.titulo), autor: esc(natural(ej.autor)), anio: ej.anio, tema: esc(tx('tema.' + ej.thema_n2, ej.thema_n2)), per: esc(ej.periodo) })}</p>
        <div class="ej-tabla" role="table">
          <div class="ej-fila ej-cab" role="row"><span>${t('th.plataforma')}</span><span>${t('ind.ej.bruto')}</span><span>ILNC</span><span>${t('ind.ej.pct')}</span><span>${t('ind.ej.top')}</span></div>
          ${KIS.map(filaEj).join('')}</div>
        <p class="ej-fin">${casillas(ej)} ${t('ind.ej.fin', { n: ej.transversalidad, m: ej.transversalidad })} ${contraste()}</p></div>` : '';

    // 3. Indicadores derivados: nombre, glifo, definición y a qué se aplican
    const APLICA = { ilnc: ['obras'], pct: ['obras'], top: ['obras'], h: ['autores', 'editoriales'], pp: ['autores', 'editoriales'], transv: ['obras'] };
    const derivado = k => {
      const s = t('ind.d.' + k), i = s.indexOf('. ');
      return `<article class="der">${glifoInd(k)}<h3>${esc(s.slice(0, i))}</h3><p>${esc(s.slice(i + 2))}</p>
        <p class="der-ap">${t('ind.aplica')}: ${APLICA[k].map(e => `<span>${t('rk.' + e).toLowerCase()}</span>`).join('')}</p></article>`;
    };

    // 4. Catálogo agrupado por plataforma, con dónde se usa cada indicador (R ranking, P ficha, F filtro)
    const ORDEN_PL = ['GD', 'CCBIP', 'REBIUN', 'Wikipedia', 'DILVE', 'Open Library', 'Wikidata'];
    const grupos = ORDEN_PL.map(pl => [pl, DIC.filter(d => d.tipo === 'indicador' && (d.plataforma === pl || (pl === 'GD' && d.plataforma === 'Goodreads')))]).filter(([, l]) => l.length);
    const pills = c => (c ? c.split('').map(x => `<b class="ap" title="${esc(t('ap.' + x))}">${x}</b>`).join('') : '<span class="gris">—</span>');
    const catalogo = grupos.map(([pl, l]) => {
      const k = PLAT_DE[pl];
      return `<section class="cat-pl" style="--p:${k ? `var(--c-${k})` : 'var(--tinta)'}">
        <h3><i class="punto"></i>${esc(pl)} <span class="gris">· ${t('ind.cat.n', { n: l.length })}</span></h3>
        <div class="cat-g"><span class="cat-h"></span>${['obras', 'autores', 'editoriales'].map(e => `<span class="cat-h">${t('rk.' + e)}</span>`).join('')}
        ${l.map(d => `<div class="cat-i"><p><b>${esc(d[L] || d.es)}</b>${d.ki ? ` <span class="ki-tag">${esc(d.ki)}</span>` : ''} <span class="gris">· ${esc(d['mide_' + L] || d.mide_es)}</span></p>
          <p class="cat-calc">${esc(d['calculo_' + L] || d.calculo_es)}</p></div>${[d.obras, d.autores, d.editoriales].map(c => `<span class="cat-ap">${pills(c)}</span>`).join('')}`).join('')}</div></section>`;
    }).join('');

    // 5. Periodos: los cortes de los rankings sobre una regla de años
    const tramo = (a, b, et, n, cls) => `<span class="pt ${cls}" style="grid-column:${a - 2001 + 2} / ${b - 2001 + 3}"><b>${et}</b>${n ? `<span>${t('ind.per.obras', { n: f(n) })}</span>` : ''}</span>`;
    const periodos = `<div class="per-g">
        <span class="per-rot">${t('ind.per.cortes')}</span>${[[2001, 2008], [2009, 2016], [2017, 2025]].map(([a, b]) => tramo(a, b, `${a}-${b}`, (r.obras_por_corte || {})[`${a}-${b}`], 'pt-c')).join('')}
        <span class="per-rot"></span>${[2001, 2005, 2009, 2013, 2017, 2021, 2025].map(a => `<span class="per-a" style="grid-column:${a - 2001 + 2}">${a}</span>`).join('')}
      </div>`;

    // 6. Qué entra: las reglas de entrada y en cuántas plataformas está cada obra incluida (el recorrido entero, en el embudo)
    const trv = r.transversalidad || {}, mxT = Math.max(1, ...Object.values(trv));
    const inclusion = `<p>${t('ind.inc.txt', { grafo: f(r.obras_grafo), corpus: f(r.corpus.obras), autores: f(r.autores), editoriales: f(r.editoriales) })}</p>
      <h3 class="h3-ind">${t('ind.tr.titulo')}</h3>
      <div class="trv">${[1, 2, 3, 4].map(n => `<div class="trv-f"><span class="trv-cs">${KIS.map((p, i) => `<i class="cs p-${p}${i < n ? ' on' : ''}" aria-hidden="true">${INICIAL[p]}</i>`).join('')}</span>
        <span class="trv-l">${t(n === 1 ? 'ind.tr.uno' : 'ind.tr.n', { n })}</span><span class="emb-b"><i class="in" style="width:${((100 * (trv[n] || 0)) / mxT).toFixed(2)}%"></i></span>
        <b class="emb-v">${f(trv[n] || 0)}</b><span class="gris trv-p">${f((100 * (trv[n] || 0)) / r.obras_grafo, 1)}${PC}</span></div>`).join('')}</div>
      <p class="nota-ind">${t('ind.tr.nota')}</p>
      <p>${t('ind.var.txt', { grafo: f(r.obras_grafo), obras: f(r.obras) })}</p>`;

    // 7. Límites, en fichas numeradas con lo que afectan
    const LIM_P = ['gd', '', 'cc', 'wp', '', ''];
    const limites = [1, 2, 3, 4, 5, 6].map(i => `<article class="lim" style="--p:${LIM_P[i - 1] ? `var(--c-${LIM_P[i - 1]})` : 'var(--tinta)'}">
        <p class="lim-n">${String(i).padStart(2, '0')}<span>${t('ind.lim.tag.' + i)}</span></p><p>${t('ind.lim.' + i)}</p></article>`).join('');

    pon(`<h1>${t('nav.indicadores')}</h1><p class="lede ind-lede">${t('ind.lede')}</p><p class="entrada">${t('ind.entrada')}</p>
      <nav class="ac-indice ind-ix" aria-label="${esc(t('ind.ix.aria'))}">${SECC.map((k, i) => `<a href="#ind-${k}"><span class="ac-n">${String(i + 1).padStart(2, '0')}</span>${t('ind.ix.' + k)}</a>`).join('')}</nav>
      ${h2('flujo', t('ind.ix.flujo'))}<p class="sub-ind">${t('ind.fl.sub')}</p>${flujo}
      ${h2('ki', t('ind.ki.titulo'))}<p class="sub-ind">${t('ind.ki.sub')}</p>
      <div class="ki-fichas">${['gd', 'cc', 'rb', 'wp', 'dl'].map(fichaKI).join('')}</div>
      ${ej ? h2('ej', t('ind.ej.titulo')) + ejemplo : ''}
      ${h2('der', t('ind.der.titulo'))}<p class="sub-ind">${t('ind.der.sub')}</p>
      <div class="ders">${['ilnc', 'pct', 'top', 'h', 'pp', 'transv'].map(derivado).join('')}</div>
      ${h2('cat', t('ind.cat.titulo'))}<p class="sub-ind">${t('ind.cat.sub')}</p>
      <p class="ap-ley">${['R', 'P', 'F'].filter(x => DIC.some(d => d.tipo === 'indicador' && (d.obras + d.autores + d.editoriales).includes(x))).map(x => `<span><b class="ap">${x}</b>${t('ap.' + x + '.txt')}</span>`).join('')}</p>
      <div class="cats">${catalogo}</div>
      ${h2('per', t('ind.per.titulo'))}${periodos}<p>${t('ind.per.txt')}</p>
      ${h2('inc', t('ind.inc.titulo'))}${inclusion}
      ${h2('lim', t('ind.lim.titulo'))}<p class="sub-ind">${t('ind.lim.sub')}</p><div class="lims">${limites}</div>`);
  }
  const cita = k => `<p class="cita">${esc(t(k)).replace(/(https:\/\/doi\.org\/\S+)/, '<a href="$1">$1</a>')}</p>`;
  // Fichas de las publicaciones del proyecto: portada, edición, enlaces y cita que se copia
  const DOI = { atlas: '10.5281/zenodo.25002350', atlasEn: '10.5281/zenodo.25004795', kg: '10.5281/zenodo.24389467', ds: '10.5281/zenodo.24387853', libro: '10.1515/9783112226995', datos: '10.5281/zenodo.25079749' };
  const portadaImg = k => `<img src="../assets/portadas/${k}.jpg" alt="" width="480" height="679" loading="lazy">`;
  const citaPub = (id, k) => `<details class="pub-cita"><summary>${t('at.citar')}</summary>
    <p class="cita" id="${id}">${esc(t(k)).replace(/(https:\/\/doi\.org\/\S+)/, '<a href="$1">$1</a>')}</p><button class="boton" data-copiar="${id}">${t('pf.copiar')}</button></details>`;
  const botonPub = (d, tit, det) => `<a class="pub-b" href="https://doi.org/${d}"><b>${tit}</b><span>${det}</span></a>`;
  const piePub = (d, extra) => `<p class="pub-pie"><a class="doi" href="https://doi.org/${d}">doi.org/${d}</a>${extra ? ' · ' + extra : ''}</p>`;
  function publicaciones() {
    const EN = LANG === 'en';
    const atlas = `<article class="pub pub-atlas">
        <div class="escaparate esc-doble">${(EN ? ['es', 'en'] : ['en', 'es']).map((l, i) => `
          <a class="portada ${i ? 'p-frente' : 'p-atras'}" href="https://doi.org/${l === 'es' ? DOI.atlas : DOI.atlasEn}" title="${esc(t('dg.atlas.' + l))}" tabindex="-1" aria-hidden="true">${portadaImg('atlas_' + l)}<span class="lengua">${l.toUpperCase()}</span></a>`).join('')}
        </div>
        <div class="pub-cuerpo">
          <p class="pub-tipo">${t('pub.atlas.tipo')}</p>
          <h3 class="pub-tit">${t('at.titulo')}</h3>
          <p class="pub-aut">${t('at.autores')}</p>
          <ul class="pub-cifras">${[[344501, 'ediciones'], [252854, 'obras'], [97936, 'autores'], [9, 'infra']].map(([v, k]) => `<li><b>${f(v)}</b>${t('pub.c.' + k)}</li>`).join('')}</ul>
          <div class="pub-acc">
            <div class="pub-botones">${botonPub(DOI.atlas, t('dg.atlas.es'), t('pub.pdf', { p: f(345), mb: f(12.2, 1) }))}${botonPub(DOI.atlasEn, t('dg.atlas.en'), t('pub.pdf', { p: f(147), mb: f(5.3, 1) }))}</div>
            ${piePub(EN ? DOI.atlasEn : DOI.atlas, 'CC BY 4.0 · Zenodo')}${citaPub('cita-atlas', EN ? 'cita.atlas_en' : 'cita.atlas')}
          </div>
        </div></article>`;
    const tarjeta = (k, portada, cab, cuerpo, acc) => `<article class="pub pub-c">
        <a class="escaparate" href="https://doi.org/${DOI[k]}" tabindex="-1" aria-hidden="true">${portada}</a>
        <div class="pub-cuerpo">${cab}${cuerpo}<div class="pub-acc">${acc}</div></div></article>`;
    const kg = tarjeta('kg', `<span class="portada">${portadaImg('kg')}</span>`,
      `<p class="pub-tipo">${t('pub.kg.tipo')}</p><h3 class="pub-tit">LETRAL-IA Knowledge Graph</h3>
       <p class="pub-sub">Construcción y descripción de un grafo de conocimiento de la ficción editada en España, 2001-2025</p><p class="pub-aut">${t('pub.aut3')}</p>`,
      `<p class="pub-desc">${t('pub.kg.desc')}</p>`,
      `<div class="pub-botones">${botonPub(DOI.kg, t('pub.leer'), t('pub.pdf.es', { p: f(80), mb: f(3.9, 1) }))}</div>${piePub(DOI.kg, 'CC BY 4.0')}${citaPub('cita-kg', 'cita.kg')}`);
    const ds = tarjeta('ds', `<span class="portada portada-css pc-datos"><span class="pc-sello">${t('pub.ds.sello')}</span><span class="pc-tit">LETRAL-IA<br>Dataset</span>
        <span class="pc-n"><b>${f(344501)}</b> ${t('pub.c.ediciones')}<br><b>45</b> ${t('pub.c.tablas')}<br><b>12</b> ${t('pub.c.fuentes')}</span><span class="pc-pie">2001-2025</span></span>`,
      `<p class="pub-tipo">${t('pub.ds.tipo')}</p><h3 class="pub-tit">LETRAL-IA Dataset</h3>
       <p class="pub-sub">Corpus bibliográfico y de recepción de ficción editada en España</p><p class="pub-aut">${t('pub.aut3')}</p>`,
      `<p class="pub-desc">${t('pub.ds.desc')}</p><p class="pub-aviso">${t('pub.ds.embargo')}</p>`,
      `<div class="pub-botones">${botonPub(DOI.ds, t('pub.ficha'), t('pub.ds.det'))}</div>${piePub(DOI.ds, 'CC BY 4.0')}${citaPub('cita-ds', 'cita.dataset')}`);
    const libro = tarjeta('libro', `<span class="portada portada-css pc-libro"><span class="pc-aut">Gallego Cuiñas · Torres-Salinas · Arroyo-Machado</span>
        <span class="pc-tit">${t('pub.libro.titulo')}</span><span class="pc-sub">${t('pub.libro.sub')}</span><span class="pc-pie">De Gruyter</span></span>`,
      `<p class="pub-tipo">${t('pub.libro.tipo')}</p><h3 class="pub-tit">${t('pub.libro.titulo')}</h3>
       <p class="pub-sub">${t('pub.libro.sub')}</p><p class="pub-aut">${t('pub.libro.aut')}</p>`,
      `<p class="pub-desc">${t('pub.libro.desc')}</p>`,
      `<div class="pub-botones">${botonPub(DOI.libro, t('pub.editorial'), 'De Gruyter · 2027')}</div>${piePub(DOI.libro)}${citaPub('cita-libro', 'cita.libro')}`);
    return `<div class="pubs">${atlas}<div class="pubs-3">${kg}${ds}${libro}</div></div>`;
  }
  async function descargas() {
    titulo(t('nav.descargas'));
    pon(`<h1>${t('nav.descargas')}</h1>
      <h2>${t('dg.informes')}</h2><p class="pub-intro">${t('pub.intro')}</p>${publicaciones()}
      <h2>${t('dg.datos')}</h2>
      <div class="dg-zen">
        <p class="dg-zen-txt">${t('dg.datos.txt')}</p>
        <p class="sub">${t('dg.zen.lista')}</p>
        <div class="pub-botones">${botonPub(DOI.datos, t('dg.zen.boton'), t('dg.zen.det'))}</div>
        ${piePub(DOI.datos, 'Zenodo')}
        <p class="dg-zen-lic">${t('dg.licencia')}</p>${citaPub('cita-datos', 'cita.datos')}
      </div>`);
  }
  function acerca() {
    titulo(t('nav.acerca'));
    const EN = LANG === 'en';
    // Índice de la página: cada sección lleva su número, como en el atlas
    const SEC = [['equipo', 'ac.dev'], ['proyecto', 'ac.proy'], ['ia', 'ac.ia'], ['licencia', 'ac.lic'], ['citar', 'ac.citar']];
    const n = i => String(i + 1).padStart(2, '0');
    const cab = i => `<h2 class="ac-h"><span class="ac-n">${n(i)}</span>${t(SEC[i][1])}</h2>`;
    const lista = k => `<ol>${t(k).split('|').map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
    // Ficha del proyecto
    const ficha = [['ac.f.titulo', t('ac.f.titulo.v')], ['ac.f.ref', 'PID2023-152400OB-I00'], ['ac.f.ip', 'Ana Gallego Cuiñas<br>Daniel Torres-Salinas'], ['ac.f.equipo', 'Wenceslao Arroyo-Machado'],
      ['ac.f.inst', t('ac.f.inst.v')], ['ac.f.fin', t('ac.f.fin.v')]].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`).join('');
    // Licencia: las tres condiciones de CC BY-NC-ND, cada una con su sello
    const sello = (s, k) => `<li><span class="ac-sello">${s}</span><b>${t('ac.lic.' + k)}</b><span>${t('ac.lic.' + k + '.d')}</span></li>`;
    const urlLic = 'https://creativecommons.org/licenses/by-nc-nd/4.0/' + (EN ? 'deed.en' : 'deed.es');
    // Logotipos institucionales, en su color y sobre blanco
    const LOGOS = [['https://www.ugr.es', 'logo_ugr.svg', 'Universidad de Granada', 'ugr'], ['', 'logo_proyecto_letral.png', 'Proyecto Letral', 'letral'], ['', 'logo_ec3.png', 'EC3 investigación', 'ec3']];
    const logo = ([u, fich, alt, cls]) => { const img = `<img class="lg-${cls}" src="../assets/${fich}" alt="${esc(alt)}">`; return u ? `<a href="${u}">${img}</a>` : `<span>${img}</span>`; };
    pon(`<h1>${t('nav.acerca')}</h1><p class="entrada">${t('ac.p1')}</p>
      <nav class="ac-indice" aria-label="${esc(t('nav.acerca'))}">${SEC.map(([id, k], i) => `<a href="#ac-${id}"><span class="ac-n">${n(i)}</span>${t(k)}</a>`).join('')}</nav>

      <section class="ac-sec" id="ac-equipo">${cab(0)}
        <div class="ac-personas">${[['DT', 'Daniel Torres-Salinas', 'ac.dev'], ['AG', 'Ana Gallego Cuiñas', 'ac.dev2']].map(([ini, nom, k]) => `
          <div class="ac-persona"><span class="ac-mono" aria-hidden="true">${ini}</span>
            <div><p class="ac-nombre">${nom}</p><p class="ac-rol">${t(k + '.rol')}</p><ul class="ac-cargos">${t(k + '.cargo').split('|').map(c => `<li>${c}</li>`).join('')}</ul></div></div>`).join('')}
        </div>
        <p class="ac-nota aviso-exp">${t('aviso.exp', { equipo: t('aviso.equipo') })}</p></section>

      <section class="ac-sec" id="ac-proyecto">${cab(1)}
        <div class="ac-g">
          <div class="ac-txt"><p>${t('ac.proy.txt')}</p>
            <a class="ac-web" href="https://letralia.eu"><img src="../assets/logo.png" alt=""><span><span class="gris">${t('ac.web.et')}</span><b>letralia.eu</b></span></a></div>
          <dl class="ac-ficha">${ficha}</dl>
        </div></section>

      <section class="ac-sec" id="ac-ia">${cab(2)}
        <p class="ac-intro">${t('ac.ia.intro')}</p>
        <div class="ac-ia3">${['1', '2', '3'].map(k => `<div class="ac-ia-c ac-ia-${k}"><h3>${t('ac.ia.h' + k)}</h3>${lista('ac.ia.l' + k)}</div>`).join('')}</div></section>

      <section class="ac-sec" id="ac-licencia">${cab(3)}
        <div class="ac-lic">
          <a class="ac-cc" href="${urlLic}"><span>CC</span><b>BY-NC-ND 4.0</b></a>
          <ul class="ac-sellos">${sello('BY', 'by')}${sello('NC', 'nc')}${sello('ND', 'nd')}</ul>
        </div>
        <p class="ac-intro">${t('ac.lic.txt')}</p>
        <p class="ac-sinlucro">${t('ac.lic.fin')}</p>
        <p class="ac-nota">${t('ac.lic.nota')} <a href="${urlLic}">${t('ac.lic.ver')}</a>.</p></section>

      <section class="ac-sec" id="ac-citar">${cab(4)}
        <p class="ac-cita-et">${t('ac.cita.web')}</p>
        <div class="ac-cita"><p class="cita" id="cita-plataforma">${esc(t('cita.plataforma')).replace(/(https:\/\/doi\.org\/\S+)/, '<a href="$1">$1</a>')}</p><button class="boton" data-copiar="cita-plataforma">${t('pf.copiar')}</button></div>
        <p class="ac-cita-et">${t('ac.cita.datos')}</p>
        <div class="ac-cita"><p class="cita" id="cita-datos-ac">${esc(t('cita.datos')).replace(/(https:\/\/doi\.org\/\S+)/, '<a href="$1">$1</a>')}</p><button class="boton" data-copiar="cita-datos-ac">${t('pf.copiar')}</button></div>
        <p class="ac-nota">${t('ac.version')}</p></section>

      <section class="ac-inst"><h2>${t('ac.inst')}</h2><div class="ac-logos">${LOGOS.map(logo).join('')}</div></section>
      <section class="ac-inst ac-fin"><h2>${t('ac.fin')}</h2><p>${t('ac.fin.txt')}</p>
        <img src="../assets/logo_financiacion.svg" alt="${esc(t('ac.fin.alt'))}"></section>`);
  }

  // ------------------------------------------------------------------ arranque
  /* ---------- juego: «Asalto a la cima», incrustado como una sección más ---------- */
  function juego() {
    titulo(t('juego.titulo'));
    pon(`<iframe class="juego-marco" id="juego-marco" src="../juego/index.html?lang=${LANG}&dentro=1" title="${esc(t('juego.ayuda'))}"></iframe>`);
    // el marco crece con el juego: mismo origen, así que se mide su documento
    const m = $('#juego-marco');
    m.addEventListener('load', () => {
      const d = m.contentDocument; if (!d) return;
      const ajusta = () => { m.style.height = Math.max(420, d.body.scrollHeight + 8) + 'px'; };
      ajusta(); if (window.ResizeObserver) new ResizeObserver(ajusta).observe(d.body); else setInterval(ajusta, 500);
    });
  }

  const PAGINAS = { juego, index: inicio, rankings, visualizacion, obra: perfilObra, autor: () => perfilAgente(true), editorial: () => perfilAgente(false), indicadores, descargas, acerca };
  datos('diccionario.csv').then(rows => {
    DIC = rows; rows.forEach(r => { T[r.clave] = r; });
    marco();
    return (PAGINAS[PAGE] || inicio)();
  }).catch(err => {
    console.error(err);
    const m = document.getElementById('main') || document.body;
    m.innerHTML = '<p class="aviso">No se han podido cargar los datos. The data could not be loaded.</p>';
  });
})();
