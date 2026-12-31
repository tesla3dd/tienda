// Adorno de Año Nuevo: número que pasa de 2026 a 2027, cuenta regresiva hasta la medianoche de Ecuador,
// fuegos artificiales y, en el dohyo, el robot 27 sacando al 26.
// Fuera de las fechas de config.js no agrega nada a la página.
(function () {
  "use strict";
  var N = (window.TIENDA_CONFIG || {}).anioNuevo;
  if (!N || !N.activo) return;
  var medianoche = Date.parse(N.anio + "-01-01T00:00:00-05:00");
  var fin = Date.parse(N.hasta + "T23:59:59-05:00");
  var ahora = Date.now();
  if (!(ahora >= Date.parse(N.desde + "T00:00:00-05:00") && ahora <= fin)) return;

  var hero = document.querySelector(".hero"), saludo = document.getElementById("saludo");
  if (!hero || !saludo) return;
  document.body.classList.add("anio-nuevo");

  // Número grande: la última cifra gira de la del año viejo a la del nuevo.
  var nuevo = String(N.anio), viejo = String(N.anio - 1);
  var caja = document.createElement("div");
  caja.className = "anio";
  caja.innerHTML =
    '<p class="anio-num" role="img" aria-label="' + nuevo + '"><span aria-hidden="true">' + nuevo.slice(0, 3) + '</span>' +
    '<span class="rodillo" aria-hidden="true"><span><i>' + viejo.slice(3) + "</i><i>" + nuevo.slice(3) + "</i></span></span></p>" +
    '<p class="anio-txt"></p>';
  saludo.after(caja);
  var txt = caja.querySelector(".anio-txt"), reloj;

  function z(n) { return (n < 10 ? "0" : "") + n; }
  function actualizar() {
    var s = Math.ceil((medianoche - Date.now()) / 1000);
    if (s > 0) {
      saludo.textContent = "Último día del " + viejo;
      txt.innerHTML = "Faltan <b>" + z(Math.floor(s / 3600)) + ":" + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60) + "</b> para el " + nuevo;
    } else {
      saludo.textContent = "¡Feliz Año Nuevo!";
      txt.textContent = "Gracias por acompañarnos en el " + viejo + ". Vamos por más competencias.";
      document.body.classList.add("ya-es");
      clearInterval(reloj);
    }
  }
  reloj = setInterval(actualizar, 1000);
  actualizar();

  // Fuegos artificiales: [x %, y %, tamaño px, retraso s, color]
  var rayos = "";
  for (var a = 0; a < 360; a += 30) {
    rayos += '<g transform="rotate(' + a + ')"><path d="M0-16V-40"/><circle cy="-46" r="1.8"/><path class="corto" d="M0-12V-26" transform="rotate(15)"/></g>';
  }
  var cielo = document.createElement("div");
  cielo.className = "cielo";
  cielo.setAttribute("aria-hidden", "true");
  cielo.innerHTML = [[84, 15, 170, 0, "#ffd166"], [58, 13, 120, 1.3, "#7fa2ff"], [95, 52, 130, 2.4, "#ff7a90"], [50, 82, 110, 3.3, "#ffd166"], [70, 90, 90, 0.8, "#62e0b0"]]
    .map(function (f) {
      return '<svg viewBox="-50 -50 100 100" style="left:' + f[0] + "%;top:" + f[1] + "%;width:" + f[2] + "px;color:" + f[4] + ";--r:" + f[3] + 's">' + rayos + "</svg>";
    }).join("");
  hero.prepend(cielo);

  // Dohyo: el robot del año nuevo empuja al del año viejo.
  var ring = hero.querySelector(".ring svg");
  if (ring) {
    ring.querySelectorAll(".bot").forEach(function (b) { b.remove(); });
    ring.insertAdjacentHTML("beforeend", [["nuevo", 48, nuevo], ["viejo", 84, viejo]].map(function (b) {
      return '<g class="sumo ' + b[0] + '"><rect x="' + b[1] + '" y="84" width="34" height="32" rx="5"/><text x="' + (b[1] + 17) + '" y="106">' + b[2].slice(2) + "</text></g>";
    }).join(""));
    hero.querySelector(".ring figcaption").textContent = "El " + nuevo + " saca al " + viejo + " del dohyo";
  }
})();
