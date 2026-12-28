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

  // Botón debajo de las canciones y carta de renovación
  textoBotonCarta: "¡Apretame!",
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
    subtitulo: "Oficialmente renovado un año más sin espacio personal.",
    saludo: "Para mi persona favorita,",
    parrafosCarta: [
      "Gracias por cada risa, por los abrazos y por hacer que los días con vos sean mucho más lindos. Sé que este año no ha sido el mejor para nosotros y nos tocó vivir algo duro, pero que con mucho amor vamos sanando de a poco; quizás a mí me cueste la vida sanar ese dolor, pero te tengo a vos como mi mejor compañero y gracias por eso, bebé.",
      "Te amo muchísimo.",
      "Hice estas canciones pensando en vos en dos versiones, inglés y español —tanto las letras como la pista—. Sinceramente, es el detalle que más miedo me dio hacer, así que espero de corazón que te gusten mucho.",
      "No hay nadie más con quien quiera compartir este 2027: los planes que vienen, las locuras de siempre y esos momentos chiquitos que al final terminan siendo mis favoritos.",
      {
        juego: "It Takes Two",
        imagenes: [
          { archivo: "assets/juegos/it-takes-two.jpg", titulo: "It Takes Two" }
        ],
        texto:
          "Jugando a It Takes Two me quedó clarísimo que somos el mejor equipo. Que por más que se nos complique el panorama, le erremos al camino o nos caigamos mil veces en el mismo nivel, siempre le encontramos la vuelta juntos y seguimos adelante."
      },
      {
        juego: "Unravel Two",
        imagenes: [
          { archivo: "assets/juegos/unravel-two.jpg", titulo: "Unravel Two" }
        ],
        texto:
          "Con Unravel Two me pasa parecido: siento que somos un poco eso, dos personas tirando del mismo hilo. A veces me toca sostenerte para que no te caigas, otras veces sos vos el que me impulsa para llegar más alto, pero siempre vamos para el mismo lado."
      },
      {
        juego: "Dead Space",
        imagenes: [
          { archivo: "assets/juegos/dead-space.jpg", titulo: "Dead Space" }
        ],
        texto:
          "Y aunque en Dead Space no jugué a la par tuya, disfruté un montón acompañarte, verte jugar y darte una mano cuando se complicaba o te perdías en el mapa. Y quiero que sepas que eso no es solo en los juegos: voy a estar ahí para acompañarte y darte una mano siempre en tu camino y en cada uno de tus logros."
      },
      {
        juego: "Shadow of the Colossus",
        imagenes: [
          { archivo: "assets/juegos/shadow-of-the-colossus.jpg", titulo: "Shadow of the Colossus" }
        ],
        texto:
          "En Shadow of the Colossus (donde admito que vos bajaste 11 colosos y yo 5, jajaja), más allá del marcador entendí algo re lindo: que no hace falta ser valiente todo el tiempo ni poder con todo sola. Cuando algo me da miedo, me supera o me agarra el pánico, saber que estás ahí para agarrar el joystick y ayudarme me da una paz enorme."
      },
      {
        juego: "Call of Duty · Mortal Kombat",
        imagenes: [
          { archivo: "assets/juegos/call-of-duty.jpg", titulo: "Call of Duty" },
          { archivo: "assets/juegos/mortal-kombat.jpg", titulo: "Mortal Kombat" }
        ],
        texto:
          "Y bueno… después están Call of Duty y Mortal Kombat, donde nos olvidamos de ser equipo, nos matamos a tiros o me metés un fatality sin piedad. Nos enroscamos como si nos fuera la vida en eso, pero al final siempre terminamos muertos de risa."
      },
      "Gracias por ser mi compañero de aventuras y mi rival favorito. No importa qué dificultades nos toque pasar afuera ni qué tan difícil se ponga la vida: mientras lo juguemos juntos, sé que siempre vamos a ganar.",
      {
        destacado: true,
        texto: "Seamos como It Takes Two, siempre un equipo en todo!"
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
