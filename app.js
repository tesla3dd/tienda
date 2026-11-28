(function () {
  "use strict";
  var C = window.TIENDA_CONFIG || {};
  var CLAVE = "tesla3d-carrito-v1";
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
      orden: i
    };
  }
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
        pintarCategorias(); pintarProductos(); pintarCarrito();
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
      if (!p || p.precio == null) { delete carrito[id]; return; }
      carrito[id] = Math.min(carrito[id], tope(p));
      if (carrito[id] <= 0) delete carrito[id];
    });
    guardarCarrito();
  }
  function agregar(id, delta) {
    var p = porId(id); if (!p) return;
    var actual = carrito[id] || 0;
    var nuevo = Math.max(0, Math.min(actual + delta, tope(p)));
    if (delta > 0 && nuevo === actual) { avisar("No hay más stock de este producto."); return; }
    if (nuevo === 0) delete carrito[id]; else carrito[id] = nuevo;
    guardarCarrito(); pintarCarrito(); pintarProductos();
    if (delta > 0) avisar("Agregado: " + p.nombre);
  }
  function lineas() {
    return Object.keys(carrito).map(function (id) {
      var p = porId(id); return p ? { p: p, cant: carrito[id], sub: p.precio * carrito[id] } : null;
    }).filter(Boolean);
  }

  function mensajeWhatsapp(ls) {
    var total = ls.reduce(function (a, l) { return a + l.sub; }, 0);
    var t = "Hola " + (C.nombre || "") + ", deseo pagar este pedido:\n\n";
    ls.forEach(function (l) {
      t += "• " + l.cant + " x " + l.p.nombre + " (" + dinero(l.p.precio) + " c/u) = " + dinero(l.sub) + "\n";
    });
    t += "\nTotal: " + dinero(total) + " " + (C.moneda || "USD");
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
    var enCarrito = carrito[p.id] || 0;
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
        '<div class="foto">' + (p.foto ? '<img loading="lazy" alt="">' : PH) +
          (p.origen ? '<span class="origen"></span>' : "") + "</div>" +
        '<div class="card-body">' +
          '<span class="cat"></span><h3></h3>' +
          (p.descripcion ? '<p class="desc"></p>' : "") +
          (p.incluye ? '<p class="incluye"><b>Incluye:</b> <span></span></p>' : "") +
          '<div class="fila"><span class="precio"></span><span class="stock ' + st.cls + '"></span></div>' +
          '<button type="button" class="btn primary add"></button>' +
        "</div>";
      if (p.foto) { var im = card.querySelector("img"); im.src = p.foto; im.alt = p.nombre; }
      if (p.origen) card.querySelector(".origen").textContent = p.origen;
      card.querySelector(".cat").textContent = p.categoria;
      card.querySelector("h3").textContent = p.nombre;
      if (p.descripcion) card.querySelector(".desc").textContent = p.descripcion;
      if (p.incluye) card.querySelector(".incluye span").textContent = p.incluye;
      card.querySelector(".precio").textContent = sinPrecio ? "Consultar" : dinero(p.precio);
      card.querySelector(".stock").textContent = st.txt;
      var btn = card.querySelector(".add");
      if (sinPrecio) { btn.textContent = "Precio por confirmar"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else if (p.stock === 0) { btn.textContent = "Agotado"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else if (lleno) { btn.textContent = "Ya tienes todo el stock (" + enCarrito + ")"; btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
      else {
        btn.textContent = enCarrito ? "Agregar otro (" + enCarrito + " en carrito)" : "Agregar al carrito";
        btn.addEventListener("click", function () { agregar(p.id, 1); });
      }
      grid.appendChild(card);
    });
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
    if (ls.length && num) {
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

  pintarContacto();
  pintarCarrito();
  cargar();
})();
