// Adorno navideño: guirnalda de LED, saludo y gorros en los robots de la portada.
// Fuera de las fechas de config.js no agrega nada a la página.
(function () {
  "use strict";
  var N = (window.TIENDA_CONFIG || {}).navidad;
  if (!N || !N.activo) return;
  var ahora = Date.now();
  var inicio = Date.parse(N.desde + "T00:00:00-05:00");
  var fin = Date.parse(N.hasta + "T23:59:59-05:00");
  if (!(ahora >= inicio && ahora <= fin)) return;

  document.body.classList.add("navidad");

  // Cada tramo mide 240 px: un cable con dos ondas y seis LED de 5 mm colgando.
  var LEDS = [[20, 9, "rojo"], [60, 13, "verde"], [100, 9, "ambar"], [140, 9, "azul"], [180, 13, "rojo"], [220, 9, "verde"]];
  var tramo = '<svg viewBox="0 0 240 40" width="240" height="40"><path class="cable" d="M0 2Q60 24 120 2Q180 24 240 2"/>' +
    LEDS.map(function (l, i) {
      return '<g class="led ' + l[2] + '" style="--i:' + i + '" transform="translate(' + l[0] + " " + l[1] + ')">' +
        '<path class="patas" d="M-2 0V7M2 0V7"/><circle class="halo" cy="13" r="10"/>' +
        '<path class="foco" d="M-5 7H5V9H4V15A4 4 0 0 1-4 15V9H-5Z"/></g>';
    }).join("") + "</svg>";
  var ancho = Math.max(screen.width, screen.height, window.innerWidth);
  var g = document.createElement("div");
  g.className = "guirnalda";
  g.setAttribute("aria-hidden", "true");
  g.innerHTML = new Array(Math.ceil(ancho / 240) + 1).join(tramo);
  document.getElementById("inicio").prepend(g);

  var finNavidad = Date.parse(N.desde.slice(0, 4) + "-12-25T23:59:59-05:00");
  document.getElementById("saludo").textContent =
    "🎄 " + (ahora <= finNavidad ? "Feliz Navidad" : "Felices fiestas") + " desde nuestro taller";

  var ring = document.querySelector(".ring svg");
  if (ring) {
    ring.insertAdjacentHTML("beforeend", [["a", 67], ["b", 133]].map(function (b) {
      return '<g class="gorro ' + b[0] + '"><g transform="translate(' + b[1] + ' 90)">' +
        '<path d="M-7-2Q-4-14 9-11Q5-8 7-2Z" fill="#d8323c"/>' +
        '<rect x="-9" y="-4" width="18" height="5" rx="2.5" fill="#fff"/><circle cx="10" cy="-10" r="2.8" fill="#fff"/></g></g>';
    }).join(""));
  }
})();
