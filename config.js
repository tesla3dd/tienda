// Configuración de la tienda. Este es el único archivo que necesitas tocar.
window.TIENDA_CONFIG = {
  nombre: "Tesla 3D Robotics",
  lema: "Robots de competencia y robótica STEAM, hechos en Ecuador",

  // Número de WhatsApp con código de país, solo dígitos. Ejemplo: "593991234567"
  whatsapp: "593996998513",

  // Datos de contacto que se muestran al pagar
  contacto: {
    correo: "",
    ciudad: "Ecuador",
    tiktok: "https://www.tiktok.com/@tesla3d_ec",
  },

  // Enlace CSV de tu Hoja de Google publicada (Archivo > Compartir > Publicar en la web > CSV).
  // Si lo dejas vacío, la tienda usa el archivo productos.csv de este repositorio.
  hojaGoogleCSV: "",

  moneda: "USD",

  // Código de la etiqueta de Google / Analytics ("GTM-..." o "G-..."). Si está vacío, no se cuenta nada.
  googleAnalytics: "GTM-PF6K6CJ3",

  // Muestra un aviso de que los precios y el stock son de ejemplo. Ponlo en false al cargar tus datos reales.
  datosDeEjemplo: false,

  // Adorno navideño: se muestra entre estas fechas (hora de Ecuador, ambas incluidas) y luego se quita solo.
  // Para quitarlo antes, pon activo en false. Para otro año, cambia las fechas.
  navidad: { activo: true, desde: "2026-12-01", hasta: "2027-01-06" },
};
