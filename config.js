/**
 * =========================================================================
 *  CONFIGURACIÓN PERSONALIZABLE — PROYECTO AGUSTÍN 2027
 * =========================================================================
 *  Editá únicamente este archivo para cambiar nombres, títulos de canciones,
 *  el texto de la carta romántica y las fotos de la galería.
 * =========================================================================
 */

window.PROYECTO_CONFIG = {
  // Pantalla 1: Portada al escanear el QR
  portada: {
    etiquetaSuperior: "PARA AGUSTÍN · 2027",
    titulo: "Tengo algo para vos",
    subtitulo: "Ponete auriculares antes de abrirlo.",
    textoBotonDetalle: "Un pequeño detalle para vos"
  },

  // Pantalla 2: Las dos canciones + botón "Necesito que me aprietes"
  seccionCanciones: {
    etiquetaSuperior: "UN PEQUEÑO DETALLE PARA VOS",
    titulo: "Tu sonrisa",
    subtitulo: "Dos versiones hechas pensando en vos. Dale play y después bajá un poquito."
  },

  // Tus dos canciones (ya cargadas en assets/audio/)
  canciones: [
    {
      numero: "01",
      titulo: "Tu sonrisa",
      nota: "Versión en español · Hecha para vos",
      archivo: "assets/audio/tu-sonrisa.mp3"
    },
    {
      numero: "02",
      titulo: "Tu sonrisa (English Version)",
      nota: "Versión en inglés",
      archivo: "assets/audio/tu-sonrisa-english.mp3"
    }
  ],

  // Botón debajo de las canciones y carta desplegable
  textoBotonCarta: "Necesito que me aprietes",
  cartaPropuesta: {
    etiqueta: "CLÁUSULA ESPECIAL · 2027",
    titulo: "Renovación de contrato",
    pregunta: "¿Te gustaría seguir conmigo este 2027?",
    botonSi: "Sí",
    botonNo: "No",
    mensajeNo: "Yo te conozco jajaja, pensaste que te la iba a poner facil?, Estás equivocado",
    duracionMensajeNoMs: 5000
  },

  // Pantalla 3: Apartado que se abre cuando aprieta "Sí"
  apartadoSi: {
    sello: "CONTRATO RENOVADO · 2027",
    titulo: "Sabía que ibas a decir que sí",
    subtitulo: "Oficialmente renovado por un año más juntos.",
    saludo: "Mi amor,",
    parrafosCarta: [
      "Gracias por cada risa, cada abrazo y por hacer que todos los días a tu lado sean hermosos. Hice estas canciones pensando en vos y en todo lo lindo que construimos juntos, tanto las letras como la pista, es el detalle que más me dio miedo hacer, espero de verdad te gusten bebé, te amo muchísimo.",
      "No hay nadie más con quien quiera compartir este 2027, los planes que vienen, las locuras de siempre y todos los momentos chiquitos que terminan siendo mis favoritos.",
      {
        juego: "It Takes Two",
        imagenes: [
          { archivo: "assets/juegos/it-takes-two.jpg", titulo: "It Takes Two" }
        ],
        texto:
          "Cuando jugamos a It Takes Two, entendí que somos el mejor equipo del mundo. Que por más que se nos vengan los problemas encima, que nos equivoquemos de camino o que nos caigamos mil veces en el mismo nivel, siempre encontramos la forma de resolverlo juntos y seguir avanzando."
      },
      {
        juego: "Unravel Two",
        imagenes: [
          { archivo: "assets/juegos/unravel-two.jpg", titulo: "Unravel Two" }
        ],
        texto:
          "Después pienso en Unravel Two, y siento que es el reflejo exacto de lo que somos: dos personas conectadas por un mismo hilo. A veces a uno le toca sostener al otro para que no caiga y otras veces impulsarnos para llegar más alto, pero siempre tirando para el mismo lado."
      },
      {
        juego: "Call of Duty · Mortal Kombat",
        imagenes: [
          { archivo: "assets/juegos/call-of-duty.jpg", titulo: "Call of Duty" },
          { archivo: "assets/juegos/mortal-kombat.jpg", titulo: "Mortal Kombat" }
        ],
        texto:
          "Y bueno… después están Call of Duty y Mortal Kombat, donde nos olvidamos de ser equipo, nos matamos a tiros o me haces una fatality sin piedad, y nos enroscamos como si nos fuera la vida en eso, pero al final siempre terminamos muertos de risa."
      },
      "Gracias por ser mi compañero de aventuras, mi rival favorito y mi lugar seguro. No importa qué nivel nos toque pasar en la vida real ni qué tan difícil se ponga el mapa, mientras los dos podamos trabajar juntos, sé que siempre vamos a ganar.",
      {
        destacado: true,
        texto: "¿Me lo prometés? Siempre vamos a luchar porque esto funcione."
      },
      {
        destacado: true,
        texto: "Te amo muchísimo."
      }
    ],
    firma: "Con todo mi amor,",
    tuNombre: "Chikorita ❤️",
    fecha: "2027",

    // Galería de fotos nuestras (poné tus fotos en assets/fotos/)
    tituloFotos: "Momentos Favoritos a tu lado",
    fotos: [
      {
        archivo: "assets/fotos/foto-1.jpg",
        epigrafe: "Uno de mis momentos favoritos con vos",
        fecha: "01"
      },
      {
        archivo: "assets/fotos/foto-2.jpg",
        epigrafe: "Siempre eligiéndote",
        fecha: "02"
      },
      {
        archivo: "assets/fotos/foto-3.jpg",
        epigrafe: "Por muchos recuerdos más este 2027",
        fecha: "03"
      }
    ]
  },

  // Textos por defecto de la tarjeta con Código QR (tarjeta-qr.html)
  tarjetaQR: {
    urlDestino: "https://agoosdelongo.github.io/Carta-Agus-2027/",
    etiqueta: "PARA AGUSTÍN",
    titulo: "Tengo algo para vos",
    subtitulo: "Escaneá el código y subí el volumen",
    pie: "EDICIÓN 2027"
  }
};
