// Textos basados en la guía "Novena Navideña Colanta 2023"
// https://colanta.com/wp-content/uploads/Novena-naviden%CC%83a-colanta-2023-1.pdf

window.NOVENA_DATA = {
  guideUrl: "https://colanta.com/wp-content/uploads/Novena-naviden%CC%83a-colanta-2023-1.pdf",

  basicPrayers: {
    gloria: {
      title: "Gloria al Padre",
      v: "Gloria al Padre, y al Hijo, y al Espíritu Santo.",
      r: "Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén."
    },
    aveMaria: {
      title: "Ave María",
      v: "Dios te salve, María, llena eres de gracia, el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús.",
      r: "Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén."
    },
    padreNuestro: {
      title: "Padre Nuestro",
      v: "Padre nuestro, que estás en el cielo, santificado sea tu Nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo.",
      r: "Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación, y líbranos del mal. Amén."
    }
  },

  prayers: {
    todosLosDias: {
      id: "oracion-todos",
      title: "Oración para todos los días",
      subtitle: "Abrimos el corazón para recibir al Niño Jesús",
      paragraphs: [
        "Benignísimo Dios de infinita caridad, que tanto amasteis a los hombres, que les disteis en vuestro Hijo la mejor prenda de vuestro amor, para que hecho hombre en las entrañas de una Virgen naciese en un pesebre para nuestra salud y remedio; yo, en nombre de todos los mortales, os doy infinitas gracias por tan soberano beneficio.",
        "En retorno de él os ofrezco la pobreza, humildad y demás virtudes de vuestro Hijo humanado, suplicándoos por sus divinos méritos, por las incomodidades con que nació y por las tiernas lágrimas que derramó en el pesebre, que dispongáis nuestros corazones con humildad profunda, con amor encendido, con total desprecio de todo lo terreno, para que Jesús recién nacido tenga en ellos su cuna y more eternamente."
      ],
      closing: "Amén.",
      counter: {
        label: "Se reza tres veces el Gloria al Padre",
        items: ["Gloria 1", "Gloria 2", "Gloria 3"],
        prayerRefs: ["gloria"]
      }
    },

    virgen: {
      id: "oracion-virgen",
      title: "Oración a la Santísima Virgen",
      subtitle: "Para todos los días",
      paragraphs: [
        "Soberana María, que por vuestras grandes virtudes y especialmente por vuestra humildad, merecisteis que todo un Dios os escogiese por madre suya; os suplico que vos misma preparéis y dispongáis mi alma y la de todos los que en este tiempo hiciesen esta novena, para el nacimiento espiritual de vuestro adorado Hijo.",
        "¡Oh dulcísima Madre! Comunicadme algo del profundo recogimiento y divina ternura con que le aguardasteis Vos, para que nos hagáis menos indignos de verle, amarle y adorarle por toda la eternidad. Amén."
      ],
      counter: {
        label: "Se reza tres veces el Ave María",
        items: ["Ave María 1", "Ave María 2", "Ave María 3"],
        prayerRefs: ["aveMaria"]
      }
    },

    sanJose: {
      id: "oracion-san-jose",
      title: "Oración a San José",
      subtitle: "Para todos los días",
      paragraphs: [
        "¡Oh Santísimo José, esposo de María y padre adoptivo de Jesús! Infinitas gracias doy a Dios porque os escogió para tan altos ministerios y os adornó con todos los dones proporcionados a tan excelente grandeza. Os ruego, por el amor que tuvisteis al Divino Niño, me abraséis en fervorosos deseos de verle y recibirle sacramentalmente, mientras en su divina esencia le veo y le gozo en el cielo. Amén."
      ],
      counter: {
        label: "Se reza el Padre Nuestro, el Ave María y el Gloria",
        items: ["Padre Nuestro", "Ave María", "Gloria"],
        prayerRefs: ["padreNuestro", "aveMaria", "gloria"]
      }
    },

    ninoJesus: {
      id: "oracion-nino-jesus",
      title: "Oración al Niño Jesús",
      subtitle: "Para todos los días",
      paragraphs: [
        "Acordaos, ¡oh dulcísimo Niño Jesús!, que dijisteis a la venerable Margarita del Santísimo Sacramento, y en persona suya a todos vuestros devotos, estas palabras tan consoladoras para nuestra pobre humanidad agobiada y doliente: «Todo lo que quieras pedir, pídelo por los méritos de mi infancia y nada te será negado».",
        "Llenos de confianza en Vos, oh Jesús, que sois la misma verdad, venimos a exponeros toda nuestra miseria. Ayudadnos a llevar una vida santa, para conseguir una eternidad bienaventurada. Concedednos por los méritos de vuestra encarnación y de vuestra infancia, la gracia de la cual necesitamos tanto.",
        "Nos entregamos a Vos, ¡oh Niño omnipotente!, seguros de que no quedará frustrada nuestra esperanza y de que en virtud de vuestra divina promesa, acogeréis y despacharéis favorablemente nuestra súplica. Amén."
      ],
      note: "Aquí hacemos una breve intención en silencio o en familia."
    }
  },

  days: [
    {
      day: 1,
      dateLabel: "16 de diciembre",
      title: "Día Primero",
      theme: "El Verbo Eterno en el seno del Padre",
      paragraphs: [
        "En el principio de los tiempos el Verbo reposaba en el seno de su Padre, en lo más alto de los cielos; allí era la causa, a la par que el modelo de toda la creación. En esas profundidades de una incalculable eternidad permanecía el Niño de Belén. Allí es donde debemos buscar sus principios que jamás han comenzado; de allí debemos datar la genealogía del Eterno, que no tiene antepasados, y contemplar la vida de complacencia infinita que allí llevaba.",
        "La vida del Verbo Eterno en el seno de su Padre era una vida maravillosa y sin embargo, misterio sublime, busca otra morada: una mansión creada. No era porque en su mansión eterna faltase algo a su infinita felicidad, sino porque su misericordia infinita anhelaba la redención y la salvación del género humano, que sin él no podría verificarse.",
        "El pecado de Adán había ofendido a un Dios y esa ofensa infinita no podría ser condonada sino por los méritos del mismo Dios. La raza de Adán había desobedecido y merecido un castigo eterno; era, pues, necesario para salvarla y satisfacer su culpa, que Dios, sin dejar el cielo, tomase la forma del hombre sobre la tierra y con la obediencia a los designios de su Padre, expiase aquella desobediencia, ingratitud y rebeldía.",
        "Era necesario en las miras de su amor, que tomase la forma, las debilidades e ignorancia inconscientes de la infancia, para expiar las debilidades e ignorancia sistemáticas del hombre; que creciese para darle crecimiento espiritual; que sufriese, para enseñarle a morir a sus pasiones y a su orgullo y por eso el Verbo Eterno ardiendo en deseos de salvar al hombre resolvió hacerse hombre también y así redimir al culpable."
      ]
    },
    {
      day: 2,
      dateLabel: "17 de diciembre",
      title: "Día Segundo",
      theme: "La Anunciación en Nazaret",
      paragraphs: [
        "El Verbo Eterno se halla a punto de tomar su naturaleza creada en la santa casa de Nazaret, en donde moraban María y José. Cuando la sombra del decreto divino vino a deslizarse sobre ella, María estaba sola y engolfada en la oración. Pasaba las silenciosas horas de la noche en la unión más estrecha con Dios y mientras oraba el Verbo tomó posesión de su morada creada. Sin embargo, no llegó inopinadamente; antes de presentarse, envió un mensajero que fue el Arcángel San Gabriel, para pedir a María de parte de Dios su consentimiento para la encarnación. El Creador no quiso efectuar este gran misterio sin la aquiescencia de su criatura.",
        "Aquel momento fue muy solemne: era potestativo en María el rehusar; con qué adorables delicias, con qué inefable complacencia aguardaría la Santísima Trinidad a que María abriese los labios y pronunciase el fiat que debió de ser suave melodía para sus oídos, y con el cual se conformaba su profunda humildad a la omnipotente voluntad divina. La Virgen inmaculada ha dado su asentimiento. El Arcángel ha desaparecido. Dios se ha revestido de una naturaleza creada; la voluntad eterna está cumplida y la creación completa.",
        "En las regiones del mundo angélico estallaba un júbilo inmenso, pero la Virgen María ni lo oía, ni hubiera prestado atención a él. Tenía inclinada la cabeza y su alma estaba sumida en un silencio que se asemejaba al de Dios. El Verbo se había hecho carne y aunque todavía invisible para el mundo, habitaba ya entre los hombres a quienes su inmenso amor había venido a rescatar.",
        "No era ya sólo el Verbo Eterno, era el Niño Jesús, revestido de la apariencia humana y justificando ya el elogio que de él han hecho todas las generaciones al llamarle: el más hermoso de los hijos de los hombres."
      ]
    },
    {
      day: 3,
      dateLabel: "18 de diciembre",
      title: "Día Tercero",
      theme: "La vida encarnada del Niño Jesús",
      paragraphs: [
        "Así había comenzado su vida encarnada el Niño Jesús. Consideremos el alma gloriosa y el santo cuerpo que había tomado, adorándolos profundamente.",
        "Admirando en primer lugar el alma de ese divino Niño, consideremos en ella la plenitud de su gracia santificadora, la de su ciencia beatífica y por la cual, desde el primer momento de su vida vio la divina Esencia más claramente que todos los ángeles y leyó lo pasado y lo porvenir con todos sus arcanos conocimientos. No supo nunca por adquisición voluntaria nada que no supiese por infusión desde el primer momento de su ser; pero él adoptó todas las enfermedades de nuestra naturaleza a que dignamente podía someterse aun cuando no fuesen necesarias para la grande obra que debía cumplir. Pidámosle que sus divinas facultades suplan la debilidad de las nuestras y les dé nueva energía; que su memoria nos enseñe a recordar sus beneficios; su entendimiento a pensar en él, su voluntad a no hacer sino lo que él quiere y en servicio suyo.",
        "Del alma del Niño Jesús pasemos ahora a su cuerpo, que era un mundo de maravillas, una obra maestra de la mano de Dios. No era, como el nuestro, una traba para el alma: era, por el contrario, un nuevo elemento de santidad. Quiso que fuese pequeño y débil como el de todos los niños, y sujeto a todas las incomodidades de la infancia, para asemejarse más a nosotros y participar de nuestras humillaciones. El Espíritu Santo formó ese cuerpecillo divino con tal delicadeza y tal capacidad de sentir, que pudiese sufrir hasta el exceso para cumplir la grande obra de nuestra redención. La belleza de ese cuerpo del divino Niño fue superior a cuanto se ha imaginado jamás; la divina sangre que por sus venas empezó a circular desde el momento de la encarnación es la que lava todas las manchas del mundo culpable. Pidámosle que lave las nuestras en el sacramento de la penitencia, para que el día de su Navidad nos encuentre purificados, perdonados y dispuestos a recibirle con amor y provecho espiritual."
      ]
    },
    {
      day: 4,
      dateLabel: "19 de diciembre",
      title: "Día Cuarto",
      theme: "La sumisión y humildad del Niño Jesús",
      paragraphs: [
        "Desde el seno de su Madre comenzó el Niño Jesús a poner en práctica su eterna sumisión a Dios, que continuó sin la menor interrupción durante toda su vida. Adoraba a su Eterno Padre, le amaba, se sometía a su voluntad; aceptaba con resignación el estado en que se hallaba, conociendo toda su debilidad, toda su humillación, todas sus incomodidades.",
        "¿Quién de nosotros quisiera retroceder a un estado semejante con el pleno goce de la razón y de la reflexión? ¿Quién pudiera sostener a sabiendas un martirio tan prolongado, tan penoso de todas maneras? Por ahí entró el Divino Niño en su dolorosa y humillante carrera; así empezó a anonadarse delante de su Padre; a enseñarnos lo que Dios merece por parte de su criatura; a expiar nuestro orgullo, origen de todos nuestros pecados y hacernos sentir toda la criminalidad y el desorden de este orgullo.",
        "Deseamos hacer una verdadera oración: empecemos por formarnos de ella una exacta idea contemplando al Niño en el seno de su Madre. El divino Niño ora y ora del modo más excelente. No habla, no medita ni se deshace en tiernos afectos. Su mismo estado, aceptado con la intención de honrar a Dios, es su oración y ese estado expresa altamente todo lo que Dios merece y de qué modo quiere ser adorado de nosotros.",
        "Unámonos a las oraciones del Niño Dios en el seno de María; unámonos al profundo abatimiento y sea este el primer efecto de nuestro sacrificio a Dios. Démonos a Dios no para ser algo como lo pretende continuamente nuestra vanidad, sino para ser nada, para quedar enteramente consumidos y anonadados, para renunciar a la estimación de nosotros mismos, a todo cuidado de nuestra grandeza aunque sea espiritual, a todo movimiento de vanagloria. Desaparezcamos a nuestros propios ojos y que Dios solo sea todo para nosotros."
      ]
    },
    {
      day: 5,
      dateLabel: "20 de diciembre",
      title: "Día Quinto",
      theme: "La dulce espera de María",
      paragraphs: [
        "Ya hemos visto la vida que llevaba el Niño Jesús en el seno de su purísima Madre; veamos hoy también la vida que llevaba María, durante el mismo espacio de tiempo. Necesidad hay de que nos detengamos en ella si queremos comprender, en cuanto es posible a nuestra limitada capacidad, los sublimes misterios de la Encarnación y el modo como hemos de corresponder a ellos.",
        "María no cesaba de suspirar por el momento en que gozaría de esa visión beatífica terrestre: la faz de Dios encarnado. Estaba a punto de ver aquella faz humana que debía iluminar el cielo durante toda la eternidad. Iba a leer el amor filial en aquellos mismos ojos cuyos rayos debían esparcir para siempre la felicidad en millones de elegidos. Iba a ver aquel rostro todos los días, a todas horas, cada instante durante muchos años. Iba a verle en la ignorancia aparente de la infancia, en los encantos particulares de la juventud y en la serenidad reflexiva de la edad madura. Haría todo lo que quisiese de aquella faz divina; podría estrecharla contra la suya con toda la libertad del amor materno; cubrir de besos los labios que deberían pronunciar la sentencia a todos los hombres; contemplarla a su gusto durante su sueño o despierto, hasta que la hubiese aprendido de memoria. ¡Cuán ardientemente deseaba ese día!",
        "Tal era la vida de expectativa de María: era inaudita en sí misma, mas no por eso dejaba de ser el tipo magnífico de toda vida cristiana. No nos contentemos con admirar a Jesús residiendo en María, sino pensemos que en nosotros también reside por esencia, potencia y presencia.",
        "Sí, Jesús nace continuamente en nosotros y de nosotros, por las buenas obras que nos hace capaces de cumplir y por nuestra cooperación a la gracia; de manera que el alma del que se halla en gracia es un seno perpetuo de María, un Belén interior sin fin. Después de la comunión, Jesús habita en nosotros, durante algunos instantes, real y sustancialmente como Dios y como hombre, porque el mismo Niño que estaba en María está también en el Santísimo Sacramento. ¿Qué es todo esto sino una participación de la vida de María durante esos maravillosos meses y una expectativa llena de delicias como la suya?"
      ]
    },
    {
      day: 6,
      dateLabel: "21 de diciembre",
      title: "Día Sexto",
      theme: "El decreto de empadronamiento hacia Belén",
      paragraphs: [
        "Jesús había sido concebido en Nazaret, domicilio de José y María, y allí era de creerse que había de nacer, según todas las probabilidades. Mas Dios lo tenía dispuesto de otra manera y los profetas habían anunciado que el Mesías nacería en Belén de Judá, ciudad de David.",
        "Para que se cumpliera esta predicción, Dios se sirvió de un medio que no parecía tener ninguna relación con este objeto, a saber: la orden dada por el emperador Augusto de que todos los súbditos del imperio romano se empadronasen en el lugar de donde eran originarios. María y José, como descendientes que eran de David, no estaban dispensados de ir a Belén; y ni la situación de la Virgen Santísima, ni la necesidad en que estaba José del trabajo diario que le aseguraba la subsistencia, pudo eximirles de este largo y penoso viaje, en la estación más rigurosa e incómoda del año.",
        "No ignoraba Jesús en qué lugar debía nacer, e inspira a sus padres que se entreguen a la Providencia, y que de esta manera concurran inconscientemente a la ejecución de sus designios. Almas interiores: observad este manejo del Divino Niño, porque es el más importante de la vida espiritual; aprended que quien se haya entregado a Dios ya no ha de pertenecerse a sí mismo, ni ha de querer a cada instante sino lo que Dios quiera para él, siguiéndole ciegamente aun en las cosas exteriores, tales como el cambio de lugar donde quiera que le plazca conducirle. Ocasión tendréis de observar esta dependencia y esta fidelidad inviolable en toda la vida de Jesucristo, y este es el punto sobre el cual se han esmerado en imitarle los santos y las almas verdaderamente interiores, renunciando absolutamente a su propia voluntad."
      ]
    },
    {
      day: 7,
      dateLabel: "22 de diciembre",
      title: "Día Séptimo",
      theme: "El viaje de María y José",
      paragraphs: [
        "Representémonos el viaje de María y José hacia Belén, llevando consigo, aún no nacido, al creador del Universo, hecho hombre. Contemplemos la humildad y la obediencia de ese Divino Niño, que aunque de raza judía y habiendo amado durante siglos a su pueblo con una predilección inexplicable obedece así a un príncipe extranjero que forma el censo de población de su provincia, como si hubiese para él en esa circunstancia algo que le halagase, y quisiese apresurarse a aprovechar la ocasión de hacerse empadronar oficial y auténticamente como súbdito en el momento en que venía al mundo. ¿No es extraño que la humillación, que causa tan invencible repugnancia a la criatura, parezca ser la única cosa creada que tenga atractivos para el Creador? ¿No nos enseñará la humildad de Jesús a amar esa hermosa virtud?",
        "El anhelo de José, la expectativa de María son cosas que no puede expresar el lenguaje humano. El Padre Eterno se halla, si nos es lícito emplear esta expresión, adorablemente impaciente por dar a su Hijo único al mundo y verle ocupar su puesto entre las criaturas visibles. El Espíritu Santo arde en deseos de presentar a la luz del día esa santa humanidad, que Él mismo ha formado con divino esmero."
      ]
    },
    {
      day: 8,
      dateLabel: "23 de diciembre",
      title: "Día Octavo",
      theme: "Buscando posada en Belén",
      paragraphs: [
        "Llegan a Belén José y María, buscando hospedaje en los mesones; pero no lo encuentran, ya por hallarse todos ocupados, ya porque se les desechase a causa de su pobreza. Empero, nada puede turbar la paz interior de los que están fijos en Dios. Si José experimentaba tristeza cuando era rechazado de casa en casa, porque pensaba en María y en el Niño, sonreíase también con santa tranquilidad cuando fijaba la mirada en su casta esposa. El Niño, aún no nacido, regocijábase de aquellas negativas, que eran el preludio de sus humillaciones venideras. Cada voz áspera, el ruido de cada puerta que se cerraba ante ellos, era una dulce melodía para sus oídos. Eso era lo que había venido a buscar. El deseo de esas humillaciones era lo que había contribuido a hacerle tomar la forma humana.",
        "¡Oh Divino Niño de Belén! Esos días que tantos han pasado en fiestas y diversiones o descansando muellemente en cómodas y ricas mansiones, han sido para vuestros padres un día de fatiga y vejaciones de toda clase. ¡Ay! el espíritu de Belén es el de un mundo que ha olvidado a Dios.",
        "¡Cuántas veces no ha sido también el nuestro! Pónese el sol el 24 de diciembre detrás de los tejados de Belén y sus últimos rayos doran la cima de las rocas escarpadas que lo rodean. Hombres groseros codean rudamente al Señor en las calles de aquella aldea oriental y cierran sus puertas al ver a su Madre. La bóveda de los cielos aparece purpurina por encima de aquellas colinas frecuentadas por los pastores. Las estrellas van apareciendo unas tras otras. Algunas horas más y aparecerá el Verbo Eterno."
      ]
    },
    {
      day: 9,
      dateLabel: "24 de diciembre",
      title: "Día Noveno",
      theme: "La noche santa en la gruta de Belén",
      paragraphs: [
        "La noche ha cerrado del todo en las campiñas de Belén. Desechados por los hombres y viéndose sin abrigo, María y José han salido de la inhospitalaria población y se han refugiado en una gruta que se encontraba al pie de la colina. Seguía a la Reina de los ángeles el jumento que les había servido de humilde cabalgadura durante el viaje y en aquella cueva hallaron un manso buey, dejado allí probablemente por alguno de los caminantes que habían ido a buscar hospedaje en la ciudad.",
        "El Divino Niño, desconocido por sus criaturas racionales, va a tener que acudir a las irracionales para que calienten con su tibio aliento la atmósfera helada de esa noche de invierno y le manifiesten con esto su humilde actitud, el respeto y la adoración que le había negado Belén. La rojiza linterna que José tenía en la mano iluminaba tenuemente ese pobrísimo recinto, ese pesebre lleno de paja, que es figura profética de las maravillas del altar y de la íntima y prodigiosa unión eucarística que Jesús ha de contraer con los hombres. María está en adoración en medio de la gruta, y así van pasando silenciosamente las horas de esa noche llena de misterio.",
        "Pero ha llegado la medianoche y de repente vemos dentro de ese pesebre antes vacío al Divino Niño esperado, vaticinado y deseado durante cuatro mil años con tan inefables anhelos. A sus pies se postra su Santísima Madre en los transportes de una adoración de la cual nada puede dar idea. José también se le acerca y le rinde el homenaje con que inaugura su misterioso e imperturbable oficio de padre adoptivo del Redentor de los hombres.",
        "La multitud de ángeles que descienden del cielo a contemplar esa maravilla sin par deja estallar su alegría y hace vibrar en los aires las armonías de ese «Gloria in excelsis», que es el eco de adoración que se produce en torno al trono del Altísimo, hecho perceptible por un instante a los oídos de la pobre tierra. Convocados por ellos, vienen en tropel los pastores de la comarca a adorar al recién nacido y a prestarle sus humildes ofrendas.",
        "Ya brilla en Oriente la misteriosa estrella de Jacob y ya se pone en marcha hacia Belén la caravana espléndida de los Reyes Magos, que dentro de pocos días vendrán a depositar a los pies del Divino Niño el oro, el incienso y la mirra, símbolos de la caridad, de la oración y de la mortificación. ¡Oh adorable Niño! Nosotros también, los que hemos hecho esta novena para prepararnos al día de vuestra Navidad, queremos ofreceros nuestra pobre adoración; no la rechacéis: venid a nuestras almas, venid a nuestros corazones llenos de amor. Encended en ellos la devoción a vuestra Santa Infancia, no intermitente y sólo circunscrita al tiempo de vuestra Navidad, sino siempre y en todos los tiempos; devoción que fiel y celosamente propagada nos conduzca a la vida eterna, librándonos del pecado y sembrando en nosotros todas las virtudes cristianas."
      ]
    }
  ],

  gozos: {
    introChorus: [
      "Dulce Jesús mío,",
      "mi Niño adorado,",
      "¡Ven a nuestras almas!",
      "¡Ven, no tardes tanto!"
    ],
    chorus: "Dulce Jesús mío,\nmi Niño adorado,\n¡Ven a nuestras almas!\n¡Ven, no tardes tanto!",
    stanzas: [
      "¡Oh Sapiencia suma del Dios soberano,\nque a infantil alcance te rebajas sacro!\n¡Oh Divino Niño, ven para enseñarnos\nla prudencia que hace verdaderos sabios!",
      "¡Oh Adonaí potente que a Moisés hablando,\nde Israel al pueblo disteis los mandatos!\n¡Ah! ven prontamente para rescatarnos,\ny que un Niño débil muestre fuerte brazo!",
      "¡Oh raíz sagrada de Jesé, que en lo alto\npresentas al orbe tu fragante nardo!\n¡Dulcísimo Niño que has sido llamado\nlirio de los valles, bella flor del campo!",
      "¡Llave de David que abre al desterrado\nlas cerradas puertas de regio palacio!\n¡Sácanos, oh Niño, con tu blanda mano,\nde la cárcel triste que labró el pecado!",
      "¡Oh lumbre de Oriente, sol de eternos rayos,\nque entre las tinieblas tu esplendor veamos!\n¡Niño tan precioso, dicha del cristiano,\nluzca la sonrisa de tus dulces labios!",
      "¡Espejo sin mancha, Santo de los santos,\nsin igual imagen del Dios Soberano!\n¡Borra nuestras culpas, salva al desterrado\ny, en forma de Niño, da al mísero amparo!",
      "¡Rey de las naciones, Emmanuel preclaro,\nde Israel anhelo, Pastor del rebaño!\n¡Niño que apacientas con suave cayado\nya la oveja arisca, ya el cordero manso!",
      "¡Ábranse los cielos y llueva de lo alto\nbienhechor rocío, como riego santo!\n¡Ven, hermoso Niño, ven Dios humanado!\n¡Luce hermosa estrella, brota, flor del campo!",
      "¡Ven, que ya María previene sus brazos,\ndo su Niño vean, en tiempo cercano!\n¡Ven, que ya José, con anhelo sacro,\nse dispone a hacerse de tu amor sagrario!",
      "¡Del débil auxilio, del doliente amparo,\nconsuelo del triste, luz del desterrado!\n¡Vida de mi vida, mi dueño adorado,\nmi constante amigo, mi divino hermano!",
      "¡Veante mis ojos de ti enamorados!\n¡Bese ya tus plantas! ¡Bese ya tus manos!\n¡Prosternado en tierra, te tiendo los brazos,\ny aún más que mis frases te dice mi llanto!"
    ],
    closing: "¡Ven, Salvador nuestro, por quien suspiramos!\n¡Ven a nuestras almas, ven no tardes tanto!"
  },

  villancicos: [
    {
      id: "anton",
      title: "Antón",
      tag: "Tradicional",
      sections: [
        {
          type: "chorus",
          lines: [
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Jesús al pesebre vamos a adorar (bis)."
          ]
        },
        {
          type: "verse",
          lines: [
            "Duérmete niño chiquito",
            "que la noche viene ya;",
            "cierra pronto tus ojitos",
            "que el viento te arrullará."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Jesús al pesebre vamos a adorar (bis)."
          ]
        },
        {
          type: "verse",
          lines: [
            "Duérmete niño chiquito",
            "que tu madre velará;",
            "cierra pronto tus ojitos",
            "porque la entristecerás."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Antón tiruriruriru,",
            "Antón tirulirurá.",
            "Jesús al pesebre vamos a adorar (bis)."
          ]
        }
      ]
    },
    {
      id: "nanita",
      title: "A la Nanita Nana",
      tag: "Arrullo",
      sections: [
        {
          type: "chorus",
          lines: [
            "A la nanita nana, nanita nana,",
            "nanita ea, mi Jesús tiene sueño,",
            "bendito sea, bendito sea."
          ]
        },
        {
          type: "verse",
          lines: [
            "Fuentecilla que corres clara y sonora,",
            "ruiseñor que en la selva cantando lloras,",
            "calla mientras la cuna se balancea,",
            "a la nanita nana, nanita ea."
          ]
        },
        {
          type: "chorus",
          lines: [
            "A la nanita nana, nanita nana,",
            "nanita ea, mi Jesús tiene sueño,",
            "bendito sea, bendito sea."
          ]
        },
        {
          type: "verse",
          lines: [
            "Manojito de rosas y de alelíes,",
            "¿qué es lo que estás soñando que te sonríes?",
            "¿Cuáles son tus sueños? Dilo, alma mía,",
            "mas, ¿qué es lo que murmuras? Eucaristía."
          ]
        },
        {
          type: "chorus",
          lines: [
            "A la nanita nana, nanita nana,",
            "nanita ea, mi Jesús tiene sueño,",
            "bendito sea, bendito sea."
          ]
        },
        {
          type: "verse",
          lines: [
            "Pajaritos y fuentes, auras y brisas,",
            "respetad ese sueño y esas sonrisas;",
            "callad mientras la cuna se balancea,",
            "que el niño está soñando, bendito sea."
          ]
        }
      ]
    },
    {
      id: "tutaina",
      title: "Tutaina",
      tag: "Alegre",
      sections: [
        {
          type: "chorus",
          lines: [
            "Tutaina tuturumá,",
            "tutaina tuturumaina,",
            "tutaina tuturumá turumá,",
            "tutaina tuturumaina."
          ]
        },
        {
          type: "verse",
          lines: [
            "Los pastores de Belén",
            "vienen a adorar al niño;",
            "la Virgen y San José",
            "los reciben con cariño."
          ]
        },
        {
          type: "chorus",
          lines: ["Tutaina tuturumá..."]
        },
        {
          type: "verse",
          lines: [
            "Tres reyes vienen también",
            "con incienso, mirra y oro,",
            "a ofrendar a Dios su bien",
            "como el más grande tesoro."
          ]
        },
        {
          type: "chorus",
          lines: ["Tutaina tuturumá..."]
        },
        {
          type: "verse",
          lines: [
            "Vamos todos a cantar",
            "con amor y alegría,",
            "porque acaba de llegar",
            "de los cielos el Mesías."
          ]
        },
        {
          type: "chorus",
          lines: ["Tutaina tuturumá..."]
        }
      ]
    },
    {
      id: "vamos-pastores",
      title: "Vamos Pastores",
      tag: "Clásico",
      sections: [
        {
          type: "chorus",
          lines: [
            "Vamos pastores, vamos,",
            "vamos a Belén,",
            "a ver en aquel niño",
            "la gloria del Edén."
          ]
        },
        {
          type: "verse",
          lines: [
            "Ese precioso niño",
            "yo me muero por él;",
            "sus ojitos me encantan,",
            "su boquita también.",
            "El padre lo acaricia,",
            "la madre mira en él,",
            "y los dos extasiados",
            "contemplan aquel ser (bis)."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Vamos pastores, vamos,",
            "vamos a Belén,",
            "a ver en aquel niño",
            "la gloria del Edén."
          ]
        },
        {
          type: "verse",
          lines: [
            "Yo pobre pastorcillo,",
            "al niño le diré,",
            "no la buenaventura:",
            "eso no puede ser.",
            "Le diré me perdone",
            "lo mucho que pequé",
            "y en la mansión eterna",
            "un ladito me dé (bis)."
          ]
        }
      ]
    },
    {
      id: "campana",
      title: "Campana sobre Campana",
      tag: "Tradicional",
      sections: [
        {
          type: "verse",
          lines: [
            "Campana sobre campana,",
            "y sobre campana una,",
            "asómate a la ventana,",
            "verás al Niño en la cuna."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Belén, campanas de Belén,",
            "que los ángeles tocan,",
            "¿qué nuevas me traéis?"
          ]
        },
        {
          type: "verse",
          lines: [
            "Recogido tu rebaño,",
            "¿a dónde vas pastorcillo?",
            "Voy a llevar al portal",
            "requesón, manteca y vino."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Belén, campanas de Belén,",
            "que los ángeles tocan,",
            "¿qué nuevas me traéis?"
          ]
        },
        {
          type: "verse",
          lines: [
            "Campana sobre campana,",
            "y sobre campana dos,",
            "asómate a la ventana,",
            "porque está naciendo Dios."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Belén, campanas de Belén,",
            "que los ángeles tocan,",
            "¿qué nuevas me traéis?"
          ]
        }
      ]
    },
    {
      id: "peces",
      title: "Los Peces en el Río",
      tag: "Alegre",
      sections: [
        {
          type: "verse",
          lines: [
            "La Virgen se está peinando",
            "entre cortina y cortina;",
            "sus cabellos son de oro",
            "y el peine de plata fina."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Pero mira cómo beben los peces en el río,",
            "pero mira cómo beben por ver al Dios nacido.",
            "Beben y beben y vuelven a beber,",
            "los peces en el río por ver a Dios nacer."
          ]
        },
        {
          type: "verse",
          lines: [
            "La Virgen está lavando",
            "y tendiendo en el romero;",
            "los pajaritos cantando",
            "y el romero floreciendo."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Pero mira cómo beben los peces en el río,",
            "pero mira cómo beben por ver al Dios nacido.",
            "Beben y beben y vuelven a beber,",
            "los peces en el río por ver a Dios nacer."
          ]
        },
        {
          type: "verse",
          lines: [
            "La Virgen se está lavando",
            "con un poco de jabón;",
            "se le picaron las manos,",
            "manos de mi corazón."
          ]
        },
        {
          type: "chorus",
          lines: [
            "Pero mira cómo beben los peces en el río,",
            "pero mira cómo beben por ver al Dios nacido.",
            "Beben y beben y vuelven a beber,",
            "los peces en el río por ver a Dios nacer."
          ]
        }
      ]
    },
    {
      id: "noche-de-paz",
      title: "Noche de Paz",
      tag: "Clásico",
      sections: [
        {
          type: "verse",
          lines: [
            "Noche de paz, noche de amor,",
            "todo duerme en derredor;",
            "entre los astros que esparcen su luz,",
            "bella anunciando al niñito Jesús,",
            "brilla la estrella de paz,",
            "brilla la estrella de paz."
          ]
        },
        {
          type: "verse",
          lines: [
            "Noche de paz, noche de amor,",
            "oye humilde el fiel pastor,",
            "coros celestes que anuncian salud,",
            "gracias y glorias en gran plenitud,",
            "por nuestro buen Redentor,",
            "por nuestro buen Redentor."
          ]
        },
        {
          type: "verse",
          lines: [
            "Noche de paz, noche de amor,",
            "ved qué bello resplandor",
            "luce en el rostro del Niño Jesús,",
            "en el pesebre, del mundo la luz,",
            "astro de eterno fulgor,",
            "astro de eterno fulgor."
          ]
        }
      ]
    },
    {
      id: "rin-rin",
      title: "Hacia Belén va una burra (Rin Rin)",
      tag: "Parrandero",
      sections: [
        {
          type: "verse",
          lines: [
            "Hacia Belén va una burra, rin, rin,",
            "yo me remendaba, yo me remendé,",
            "yo me eché un remiendo, yo me lo quité,",
            "cargada de chocolate."
          ]
        },
        {
          type: "verse",
          lines: [
            "Lleva su chocolatera, rin, rin,",
            "yo me remendaba, yo me remendé,",
            "yo me eché un remiendo, yo me lo quité,",
            "su molinillo y su anafre."
          ]
        },
        {
          type: "chorus",
          lines: [
            "María, María, ven acá corriendo,",
            "que el chocolatillo se lo están comiendo.",
            "María, María, ven acá volando,",
            "que el chocolatillo se lo están llevando."
          ]
        },
        {
          type: "verse",
          lines: [
            "En el portal de Belén, rin, rin,",
            "yo me remendaba, yo me remendé,",
            "yo me eché un remiendo, yo me lo quité,",
            "gitanillos han entrado;",
            "y al Niño que está en la cuna, rin, rin,",
            "yo me remendaba, yo me remendé,",
            "yo me eché un remiendo, yo me lo quité,",
            "los pañales le han quitado."
          ]
        },
        {
          type: "chorus",
          lines: [
            "María, María, ven acá corriendo,",
            "que el chocolatillo se lo están comiendo.",
            "María, María, ven acá volando,",
            "que el chocolatillo se lo están llevando."
          ]
        }
      ]
    }
  ]
};
