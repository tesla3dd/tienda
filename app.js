(function () {
  "use strict";
  var C = window.TIENDA_CONFIG || {};
  var CLAVE = "tesla3d-carrito-v1";
  var CLAVE_CLI = "tesla3d-cliente-v1";
  var MAX_SIN_STOCK = 10; // tope por producto cuando el stock no está definido

  var productos = [];
  var carrito = leerCarrito();
  var filtro = { categoria: "Todos", texto: "", soloStock: false, orden: "destacados" };

  var $ = function (id) { return document.getElementById(id); };
  var dinero = function (n) { return "$" + Number(n || 0).toFixed(2); };

  // ---------- Datos ----------
  function parseCSV(texto) {
    var filas = [], fila = [], campo = "", comillas = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (comillas) {
        if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') comillas = false;
        else campo += c;
      } else if (c === '"') comillas = true;
      else if (c === ",") { fila.push(campo); campo = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && texto[i + 1] === "\n") i++;
        fila.push(campo); filas.push(fila); fila = []; campo = "";
      } else campo += c;
    }
    if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
    filas = filas.filter(function (f) { return f.some(function (v) { return v.trim() !== ""; }); });
    if (!filas.length) return [];
    var cab = filas[0].map(function (h) { return normalizar(h); });
    return filas.slice(1).map(function (f) {
      var o = {};
      cab.forEach(function (h, k) { o[h] = (f[k] || "").trim(); });
      return o;
    });
  }
  function normalizar(s) {
    return s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "_");
  }
  function numero(v) {
    if (v == null || String(v).trim() === "") return null;
    var n = parseFloat(String(v).replace(/[^0-9.,-]/g, "").replace(",", "."));
    return isNaN(n) ? null : n;
  }
  function aProducto(r, i) {
    var nombre = r.nombre || r.producto || "";
    var stock = numero(r.stock);
    return {
      id: r.id || slug(nombre) || "p" + i,
      nombre: nombre,
      categoria: r.categoria || "Otros",
      precio: numero(r.precio || r["precio_(usd)"]),
      stock: stock == null ? null : Math.max(0, Math.floor(stock)),
      descripcion: r.descripcion || r.descripcion_corta || "",
      incluye: r.incluye || r.que_incluye || "",
      foto: r.foto || r["foto_(enlace)"] || "",
      origen: r.origen || "",
      caracteristicas: lista(r.caracteristicas),
      logros: lista(r.logros),
      fotos: lista(r.fotos),
      desde: fecha(r.disponible_desde),
      sinFecha: !!String(r.disponible_desde || "").trim() && !fecha(r.disponible_desde), // p. ej. "proximamente"
      orden: i
    };
  }
  function fecha(v) {
    v = String(v || "").trim(); if (!v) return null;
    var d = new Date(/T/.test(v) ? v : v + "T00:00:00-05:00");
    return isNaN(d) ? null : d;
  }
  function proximo(p) { return p.sinFecha || !!(p.desde && p.desde.getTime() > Date.now()); }
  function cuenta(d) {
    var ms = Math.max(0, d.getTime() - Date.now()), t = Math.floor(ms / 1000);
    var dd = Math.floor(t / 86400), hh = Math.floor(t % 86400 / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60;
    function z(n) { return (n < 10 ? "0" : "") + n; }
    return { dias: dd, txt: dd + " d " + z(hh) + " h " + z(mm) + " min " + z(ss) + " s", fin: ms === 0 };
  }
  function htmlCuenta(p, grande) {
    if (!p.desde) return ""; // próximamente sin fecha: no hay cuenta regresiva
    return '<div class="cuenta' + (grande ? " grande" : "") + '" data-hasta="' + p.desde.toISOString() + '"><span class="cuenta-tit">Disponible en</span><b class="cuenta-txt"></b><span class="cuenta-fecha"></span></div>';
  }
  function fechaLarga(d) {
    try { return d.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Guayaquil" }); } catch (e) { return d.toDateString(); }
  }
  function actualizarCuentas() {
    var termino = false;
    document.querySelectorAll("[data-hasta]").forEach(function (el) {
      var c = cuenta(new Date(el.getAttribute("data-hasta")));
      el.querySelector(".cuenta-txt").textContent = c.txt;
      var f = el.querySelector(".cuenta-fecha"); if (f && !f.textContent) f.textContent = fechaLarga(new Date(el.getAttribute("data-hasta")));
      if (c.fin) termino = true;
    });
    if (termino) { pintarProductos(); if (actualId) pintarDetalle(actualId); }
  }
  setInterval(actualizarCuentas, 1000);
  function lista(v) { return String(v || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean); }
  function slug(s) { return normalizar(s).replace(/[^a-z0-9_]/g, "").replace(/_/g, "-"); }

  function cargar() {
    var url = C.hojaGoogleCSV || "productos.csv";
    return fetch(url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .catch(function () {
        if (url !== "productos.csv") return fetch("productos.csv").then(function (r) { return r.text(); });
        throw new Error("sin datos");
      })
      .then(function (t) {
        productos = parseCSV(t).map(aProducto).filter(function (p) { return p.nombre; });
        ajustarCarritoAlStock();
        pintarCategorias(); pintarProductos(); pintarCarrito(); enrutar();
      })
      .catch(function () {
        $("resumen").textContent = "No se pudieron cargar los productos. Escríbenos por WhatsApp.";
      });
  }

  // ---------- Carrito ----------
  function leerCarrito() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }
  function guardarCarrito() {
    try { localStorage.setItem(CLAVE, JSON.stringify(carrito)); } catch (e) { /* sin almacenamiento */ }
  }
  function porId(id) { return productos.find(function (p) { return p.id === id; }); }
  function tope(p) { return p.stock == null ? MAX_SIN_STOCK : p.stock; }
  function ajustarCarritoAlStock() {
    Object.keys(carrito).forEach(function (id) {
      var p = porId(id);
      if (!p || p.precio == null || proximo(p)) { delete carrito[id]; return; }
      carrito[id] = Math.min(carrito[id], tope(p));
      if (carrito[id] <= 0) delete carrito[id];
    });
    guardarCarrito();
  }
  function agregar(id, delta) {
    var p = porId(id); if (!p || proximo(p)) return;
    var actual = carrito[id] || 0;
    var nuevo = Math.max(0, Math.min(actual + delta, tope(p)));
    if (delta > 0 && nuevo === actual) { avisar("No hay más stock de este producto."); return; }
    if (nuevo === 0) delete carrito[id]; else carrito[id] = nuevo;
    guardarCarrito(); pintarCarrito(); pintarProductos(); if (actualId) pintarDetalle(actualId);
    if (delta > 0) avisar(delta > 1 ? "Agregados " + delta + ": " + p.nombre : "Agregado: " + p.nombre);
  }
  function lineas() {
    return Object.keys(carrito).map(function (id) {
      var p = porId(id); return p ? { p: p, cant: carrito[id], sub: p.precio * carrito[id] } : null;
    }).filter(Boolean);
  }

  function cliente() {
    return { nombre: $("cliNombre").value.trim(), ciudad: $("cliCiudad").value.trim(), pais: $("cliPais").value.trim() };
  }
  function datosOk() { var c = cliente(); return !!(c.nombre && c.ciudad && c.pais); }
  function cargarCliente() {
    try { var c = JSON.parse(localStorage.getItem(CLAVE_CLI)) || {}; if (c.nombre) $("cliNombre").value = c.nombre; if (c.ciudad) $("cliCiudad").value = c.ciudad; if (c.pais) $("cliPais").value = c.pais; } catch (e) {}
  }
  function guardarCliente() { try { localStorage.setItem(CLAVE_CLI, JSON.stringify(cliente())); } catch (e) {} }
  function mensajeWhatsapp(ls) {
    var total = ls.reduce(function (a, l) { return a + l.sub; }, 0);
    var t = "Hola " + (C.nombre || "") + ", deseo pagar este pedido:\n\n";
    ls.forEach(function (l) {
      t += "• " + l.cant + " x " + l.p.nombre + " (" + dinero(l.p.precio) + " c/u) = " + dinero(l.sub) + "\n";
    });
    t += "\nTotal: " + dinero(total) + " " + (C.moneda || "USD");
    var c = cliente();
    t += "\n\nMis datos:\nNombre: " + c.nombre + "\nCiudad: " + c.ciudad + "\nPaís: " + c.pais;
    t += "\n\n¿Me confirman stock, envío y forma de pago?";
    return t;
  }

  // ---------- Pintar ----------
  function pintarCategorias() {
    var cats = ["Todos"];
    productos.forEach(function (p) { if (cats.indexOf(p.categoria) < 0) cats.push(p.categoria); });
    var cont = $("categorias"); cont.innerHTML = "";
    cats.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = c;
      b.setAttribute("aria-pressed", String(filtro.categoria === c));
      b.addEventListener("click", function () { filtro.categoria = c; pintarCategorias(); pintarProductos(); });
      cont.appendChild(b);
    });
  }

  var PH = '<svg class="ph" viewBox="0 0 64 48" aria-hidden="true"><rect x="8" y="14" width="48" height="22" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="18" cy="40" r="5" fill="currentColor"/><circle cx="46" cy="40" r="5" fill="currentColor"/><path d="M4 30h6M54 30h6" stroke="currentColor" stroke-width="3"/></svg>';

  function etiquetaStock(p) {
    if (proximo(p)) return { cls: "pronto", txt: "Próximamente" };
    if (p.stock == null) return { cls: "bajo", txt: "Consultar stock" };
    if (p.stock === 0) return { cls: "agotado", txt: "Agotado" };
    if (p.stock <= 2) return { cls: "bajo", txt: "Quedan " + p.stock };
    return { cls: "ok", txt: p.stock + " en stock" };
  }

  function pintarProductos() {
    var txt = filtro.texto.toLowerCase();
    var lista = productos.filter(function (p) {
      if (filtro.categoria !== "Todos" && p.categoria !== filtro.categoria) return false;
      if (filtro.soloStock && p.stock === 0) return false;
      if (txt && (p.nombre + " " + p.descripcion + " " + p.categoria).toLowerCase().indexOf(txt) < 0) return false;
      return true;
    });
    var o = filtro.orden;
    lista.sort(function (a, b) {
      if (o === "precio-asc") return (a.precio ?? 1e9) - (b.precio ?? 1e9);
      if (o === "precio-desc") return (b.precio ?? -1) - (a.precio ?? -1);
      if (o === "nombre") return a.nombre.localeCompare(b.nombre, "es");
      return a.orden - b.orden;
    });

    var disp = productos.filter(function (p) { return p.stock !== 0; }).length;
    $("resumen").textContent = productos.length + " productos · " + disp + " disponibles";

    var grid = $("productos"); grid.innerHTML = "";
    $("vacio").hidden = lista.length > 0;
    lista.forEach(function (p) {
      var st = etiquetaStock(p);
      var enCarrito = carrito[p.id] || 0;
      var sinPrecio = p.precio == null;
      var lleno = enCarrito >= tope(p);
      var card = document.createElement("article");
      card.className = "card";
      card.innerHTML =
        '<a class="foto" href="#p/' + encodeURIComponent(p.id) + '" tabindex="-1" aria-hidden="true">' + (p.foto ? '<img loading="lazy" alt="">' : PH) +
          (p.origen ? '<span class="origen"></span>' : "") + "</a>" +
        '<div class="card-body">' +
          '<span class="cat"></span><h3><a class="ver" href="#p/' + encodeURIComponent(p.id) + '"></a></h3>' +
          (p.descripcion ? '<p class="desc"></p>' : "") +
          (proximo(p) ? htmlCuenta(p) : "") +
          '<a class="mas" href="#p/' + encodeURIComponent(p.id) + '">Ver detalles →</a>' +
          '<div class="fila"><span class="precio"></span><span class="stock ' + st.cls + '"></span></div>' +
          '<button type="button" class="btn primary add"></button>' +
        "</div>";
      if (p.foto) { var im = card.querySelector("img"); im.src = p.foto; im.alt = p.nombre; }
      if (p.origen) card.querySelector(".origen").textContent = p.origen;
      card.querySelector(".cat").textContent = p.categoria;
      card.querySelector("h3 a").textContent = p.nombre;
      if (p.descripcion) card.querySelector(".desc").textContent = p.descripcion;
      card.querySelector(".precio").textContent = sinPrecio ? (proximo(p) ? "Por anunciar" : "Consultar") : dinero(p.precio);
      card.querySelector(".stock").textContent = st.txt;
      var btn = card.querySelector(".add");
      if (proximo(p)) { card.classList.add("es-pronto"); btn.textContent = "Muy pronto"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else if (sinPrecio) { btn.textContent = "Precio por confirmar"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else if (p.stock === 0) { btn.textContent = "Agotado"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else if (lleno) { btn.textContent = "Ya tienes todo el stock (" + enCarrito + ")"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else {
        btn.textContent = enCarrito ? "Agregar otro (" + enCarrito + " en carrito)" : "Agregar al carrito";
        btn.addEventListener("click", function () { agregar(p.id, 1); });
      }
      grid.appendChild(card);
    });
    actualizarCuentas();
  }

  function pintarCarrito() {
    var ls = lineas();
    var unidades = ls.reduce(function (a, l) { return a + l.cant; }, 0);
    var total = ls.reduce(function (a, l) { return a + l.sub; }, 0);
    $("contador").textContent = unidades;
    $("total").textContent = dinero(total);

    var cont = $("items"); cont.innerHTML = "";
    if (!ls.length) cont.innerHTML = '<p class="car-vacio">Tu carrito está vacío.</p>';
    ls.forEach(function (l) {
      var d = document.createElement("div");
      d.className = "item";
      d.innerHTML =
        '<div><h3></h3><div class="sub"></div></div><div class="linea"></div>' +
        '<div class="cant"><button type="button" aria-label="Quitar uno">−</button><output></output><button type="button" aria-label="Agregar uno">+</button></div>' +
        '<button type="button" class="quitar">Quitar</button>';
      d.querySelector("h3").textContent = l.p.nombre;
      d.querySelector(".sub").textContent = dinero(l.p.precio) + " c/u" + (l.p.stock != null ? " · stock " + l.p.stock : "");
      d.querySelector(".linea").textContent = dinero(l.sub);
      d.querySelector("output").textContent = l.cant;
      var bs = d.querySelectorAll(".cant button");
      bs[0].addEventListener("click", function () { agregar(l.p.id, -1); });
      bs[1].addEventListener("click", function () { agregar(l.p.id, 1); });
      bs[1].disabled = l.cant >= tope(l.p);
      d.querySelector(".quitar").addEventListener("click", function () { agregar(l.p.id, -l.cant); });
      cont.appendChild(d);
    });

    var a = $("pedirWhatsapp");
    var num = String(C.whatsapp || "").replace(/\D/g, "");
    $("sinNumero").hidden = !!num;
    var ok = datosOk();
    $("faltanDatos").hidden = !ls.length || ok;
    $("datosCliente").hidden = !ls.length;
    if (ls.length && num && ok) {
      a.href = "https://wa.me/" + num + "?text=" + encodeURIComponent(mensajeWhatsapp(ls));
      a.removeAttribute("aria-disabled");
    } else {
      a.href = "#"; a.setAttribute("aria-disabled", "true");
    }
    $("vaciar").hidden = !ls.length;
  }

  function pintarContacto() {
    document.querySelectorAll("[data-nombre]").forEach(function (e) { e.textContent = C.nombre || e.textContent; });
    document.querySelectorAll("[data-lema]").forEach(function (e) { e.textContent = C.lema || ""; });
    $("avisoEjemplo").hidden = !C.datosDeEjemplo;
    var ul = $("listaContacto"); ul.innerHTML = "";
    var k = C.contacto || {};
    var num = String(C.whatsapp || "").replace(/\D/g, "");
    function li(etq, valor, href) {
      var e = document.createElement("li");
      e.append(etq + ": ");
      if (href) { var a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = valor; e.appendChild(a); }
      else { var s = document.createElement("span"); s.textContent = valor; e.appendChild(s); }
      ul.appendChild(e);
    }
    if (num) li("WhatsApp", "+" + num, "https://wa.me/" + num);
    if (k.correo) li("Correo", k.correo);
    if (k.ciudad) li("Ubicación", k.ciudad);
    if (k.tiktok) li("TikTok", "@" + k.tiktok.split("@").pop(), k.tiktok);
  }

  // ---------- Detalle de producto ----------
  var actualId = null, cantDetalle = 1, fotoDetalle = 0, scrollLista = 0;

  function pintarDetalle(id) {
    var p = porId(id), cont = $("detalle");
    if (!p) { cont.innerHTML = '<div class="wrap"><a class="volver" href="#catalogo">← Volver al catálogo</a><p class="vacio">Este producto ya no está disponible.</p></div>'; return; }
    var st = etiquetaStock(p), enCarrito = carrito[p.id] || 0, libre = Math.max(0, tope(p) - enCarrito);
    cantDetalle = Math.max(1, Math.min(cantDetalle, libre || 1));
    var fotos = [p.foto].concat(p.fotos).filter(Boolean);
    fotoDetalle = Math.min(fotoDetalle, Math.max(0, fotos.length - 1));
    cont.innerHTML =
      '<div class="wrap">' +
        '<a class="volver" href="#catalogo">← Volver al catálogo</a>' +
        '<div class="det-grid">' +
          '<div class="det-fotos"><div class="det-foto">' + (fotos.length ? '<img alt="">' : PH) + '</div>' +
            (fotos.length > 1 ? '<div class="det-miniaturas"></div>' : "") + '</div>' +
          '<div class="det-info">' +
            '<span class="cat"></span><h1 class="det-nombre"></h1>' +
            '<div class="fila"><span class="precio"></span><span class="stock ' + st.cls + '"></span></div>' +
            (proximo(p) ? htmlCuenta(p, true) : "") +
            '<div class="det-compra' + (proximo(p) ? " pronto" : "") + '">' +
              '<div class="cant" role="group" aria-label="Cantidad"><button type="button" aria-label="Menos">−</button><output></output><button type="button" aria-label="Más">+</button></div>' +
              '<button type="button" class="btn primary add"></button>' +
            '</div>' +
            '<p class="det-encarrito muted"></p>' +
            (p.descripcion ? '<p class="det-desc"></p>' : "") +
            (p.incluye ? '<div class="det-bloque"><h2>Incluye</h2><p class="det-incluye"></p></div>' : "") +
            (p.caracteristicas.length ? '<div class="det-bloque"><h2>Características</h2><ul class="det-lista carac"></ul></div>' : "") +
            (p.logros.length ? '<div class="det-bloque"><h2>Logros de este modelo</h2><ul class="det-lista logros-modelo"></ul></div>' : "") +
            '<a class="btn ghost full det-wa" target="_blank" rel="noopener">Preguntar por WhatsApp</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    if (fotos.length) { var im = cont.querySelector(".det-foto img"); im.src = fotos[fotoDetalle]; im.alt = p.nombre; }
    if (fotos.length > 1) {
      var mini = cont.querySelector(".det-miniaturas");
      fotos.forEach(function (f, k) {
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Foto " + (k + 1));
        b.setAttribute("aria-pressed", String(k === fotoDetalle));
        var i = document.createElement("img"); i.src = f; i.alt = ""; b.appendChild(i);
        b.addEventListener("click", function () { fotoDetalle = k; pintarDetalle(id); });
        mini.appendChild(b);
      });
    }
    cont.querySelector(".cat").textContent = p.categoria;
    cont.querySelector(".det-nombre").textContent = p.nombre;
    cont.querySelector(".precio").textContent = p.precio == null ? (proximo(p) ? "Precio por anunciar" : "Consultar") : dinero(p.precio);
    cont.querySelector(".stock").textContent = st.txt;
    if (p.descripcion) cont.querySelector(".det-desc").textContent = p.descripcion;
    if (p.incluye) cont.querySelector(".det-incluye").textContent = p.incluye;
    function llenar(sel, arr) { var ul = cont.querySelector(sel); arr.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); }); }
    if (p.caracteristicas.length) llenar(".carac", p.caracteristicas);
    if (p.logros.length) llenar(".logros-modelo", p.logros);
    cont.querySelector(".det-encarrito").textContent = enCarrito ? "Tienes " + enCarrito + " en el carrito." : "";

    var out = cont.querySelector(".cant output"), bs = cont.querySelectorAll(".cant button"), btn = cont.querySelector(".add");
    var bloqueado = proximo(p) || p.precio == null || p.stock === 0 || libre === 0;
    out.textContent = bloqueado ? 0 : cantDetalle;
    bs[0].disabled = bloqueado || cantDetalle <= 1;
    bs[1].disabled = bloqueado || cantDetalle >= libre;
    bs[0].addEventListener("click", function () { cantDetalle--; pintarDetalle(id); });
    bs[1].addEventListener("click", function () { cantDetalle++; pintarDetalle(id); });
    if (proximo(p)) { btn.textContent = "Muy pronto"; btn.disabled = true; }
    else if (p.precio == null) { btn.textContent = "Precio por confirmar"; btn.disabled = true; }
    else if (p.stock === 0) { btn.textContent = "Agotado"; btn.disabled = true; }
    else if (libre === 0) { btn.textContent = "Ya tienes todo el stock"; btn.disabled = true; }
    else {
      btn.textContent = "Agregar al carrito · " + dinero(p.precio * cantDetalle);
      btn.addEventListener("click", function () { var n = cantDetalle; cantDetalle = 1; agregar(p.id, n); });
    }
    var num = String(C.whatsapp || "").replace(/\D/g, ""), wa = cont.querySelector(".det-wa");
    if (proximo(p)) wa.textContent = "Quiero que me avisen cuando salga";
    if (num) wa.href = "https://wa.me/" + num + "?text=" + encodeURIComponent("Hola " + (C.nombre || "") + (proximo(p) ? ", quiero que me avisen cuando esté disponible: " : ", tengo una consulta sobre: ") + p.nombre + "\n" + location.href);
    else wa.hidden = true;
    document.title = p.nombre + " · " + (C.nombre || "Tienda");
    actualizarCuentas();
  }

  function enrutar() {
    var m = location.hash.match(/^#p\/(.+)$/);
    var lista = document.querySelectorAll(".vista-lista");
    if (m) {
      if (!actualId) scrollLista = window.scrollY;
      var id = decodeURIComponent(m[1]);
      if (id !== actualId) { cantDetalle = 1; fotoDetalle = 0; }
      actualId = id;
      lista.forEach(function (e) { e.hidden = true; });
      $("detalle").hidden = false;
      if (productos.length) pintarDetalle(id);
      window.scrollTo(0, 0);
    } else {
      var venia = actualId; actualId = null;
      $("detalle").hidden = true;
      lista.forEach(function (e) { e.hidden = e.id === "avisoEjemplo" ? !C.datosDeEjemplo : false; });
      document.title = (C.nombre || "Tesla 3D Robotics") + " Tienda";
      var dest = location.hash && document.getElementById(location.hash.slice(1));
      if (venia && location.hash === "#catalogo") window.scrollTo(0, scrollLista);
      else if (dest) dest.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", enrutar);

  // ---------- Panel ----------
  function abrir(si) {
    $("carrito").classList.toggle("abierto", si);
    $("carrito").setAttribute("aria-hidden", String(!si));
    $("velo").hidden = !si;
    if (si) $("cerrarCarrito").focus();
  }
  var tt;
  function avisar(m) {
    var t = $("toast"); t.textContent = m; t.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 1800);
  }

  $("abrirCarrito").addEventListener("click", function () { abrir(true); });
  $("cerrarCarrito").addEventListener("click", function () { abrir(false); });
  $("velo").addEventListener("click", function () { abrir(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") abrir(false); });
  $("vaciar").addEventListener("click", function () { carrito = {}; guardarCarrito(); pintarCarrito(); pintarProductos(); });
  $("buscar").addEventListener("input", function (e) { filtro.texto = e.target.value; pintarProductos(); });
  $("soloStock").addEventListener("change", function (e) { filtro.soloStock = e.target.checked; pintarProductos(); });
  $("orden").addEventListener("change", function (e) { filtro.orden = e.target.value; pintarProductos(); });

  ["cliNombre", "cliCiudad", "cliPais"].forEach(function (id) {
    $(id).addEventListener("input", function () { guardarCliente(); pintarCarrito(); });
  });
  $("pedirWhatsapp").addEventListener("click", function (e) {
    if (this.getAttribute("aria-disabled") === "true") { e.preventDefault(); if (!datosOk()) { $("faltanDatos").hidden = false; $(cliente().nombre ? "cliCiudad" : "cliNombre").focus(); } }
  });
  // ---------- Estadísticas (Google Analytics 4) ----------
  function iniciarAnalytics() {
    var id = String(C.googleAnalytics || "").trim();
    var esGTM = /^GTM-[A-Z0-9]+$/i.test(id);
    if (!esGTM && !/^G-[A-Z0-9]+$/i.test(id)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    if (!esGTM) window.gtag("config", id);
    var sc = document.createElement("script"); sc.async = true;
    sc.src = "https://www.googletagmanager.com/" + (esGTM ? "gtm.js?id=" : "gtag/js?id=") + encodeURIComponent(id);
    document.head.appendChild(sc);
    window.addEventListener("hashchange", function () {
      var m = location.hash.match(/^#p\/(.+)$/);
      if (m) window.gtag("event", "page_view", { page_title: document.title, page_location: location.href });
    });
    $("pedirWhatsapp").addEventListener("click", function () {
      if (this.getAttribute("aria-disabled") !== "true") window.gtag("event", "pedido_whatsapp", { value: lineas().reduce(function (a, l) { return a + l.sub; }, 0), currency: C.moneda || "USD", ciudad: cliente().ciudad, pais: cliente().pais });
    });
    var av = $("avisoAnalytics"); if (av) av.hidden = false;
  }
  iniciarAnalytics();
  cargarCliente();
  pintarContacto();
  pintarCarrito();
  enrutar();
  cargar();
})();
