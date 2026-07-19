# Nuevas plataformas

Guia madre para crear nuevas escuelas usando la estructura estable de Espacio Sagrado.

## Principio base

Cada escuela debe vivir separada:

- Firebase independiente.
- Hosting independiente.
- Dominio independiente.
- Correos independientes.
- Stripe independiente.
- MercadoPago independiente, si aplica.
- Resend independiente.
- Administradores independientes.
- Alumnos, cursos, pagos y reflexiones sin mezclarse.

La misma estructura de codigo puede reutilizarse, pero los datos y servicios deben quedar separados por escuela.

## Orden recomendado

1. Cerrar identidad verbal y visual de la escuela.
2. Crear correo base de la escuela.
3. Crear proyecto Firebase.
4. Configurar Auth, Firestore, Functions, Hosting y App Check.
5. Crear dominio o usar hosting temporal de Firebase.
6. Configurar Stripe.
7. Configurar Resend.
8. Configurar secrets de Firebase.
9. Crear primer administrador.
10. Cargar logo, frase principal, imagenes y textos.
11. Crear un curso de prueba.
12. Probar registro, pago, acceso, leccion, reflexion, correo y perfil.
13. Conectar dominio final.

## Checklist tecnica por escuela

### Identidad

- Nombre exacto:
- Frase principal:
- Logo final:
- Imagen hero:
- Imagenes de cursos:
- Paleta:
- Tono de voz:
- Cursos iniciales:
- Membresia: si / no
- Certificacion: si / no

### Firebase

- Nombre del proyecto:
- ID del proyecto:
- Hosting URL:
- Dominio final:
- Auth Google activado:
- Auth email/password activado:
- App Check configurado:
- Dominios autorizados:

### Pagos

- Stripe cuenta:
- Stripe modo prueba listo:
- Stripe modo real pendiente:
- Webhook URL:
- Webhook secret:
- Price IDs membresia mensual:
- Price IDs membresia semestral:
- Price IDs membresia anual:
- MercadoPago cuenta:
- MercadoPago webhook:

### Correos

- Resend cuenta:
- Dominio de envio:
- SPF/DKIM/DMARC:
- Email remitente:
- Email de soporte:
- Plantillas base:

### Administracion

- Admin principal:
- Admin secundario:
- Alta manual probada:
- Eliminar/revocar probado:
- Correos de prueba enviados:
- Historial de correos visible:

## Ecos del Origen

### Energia

Ecos del Origen debe sentirse solar, creativo, iniciatico, geometrico y expansivo.

Palabras clave:

- Origen
- codigos solares
- arte como portal
- activacion
- geometria
- consciencia
- memoria primordial
- energia solar
- ADN cristico
- cuerpo de luz
- Merkaba
- Maestros Solares
- soberania espiritual
- experiencias de conciencia

### Frase base

Arte, codigos solares y experiencias de conciencia para recordar la luz del Origen.

### Hero sugerido

Cada obra es un portal. Cada experiencia, una activacion. Cada camino, un eco que te devuelve al Origen.

### Membresia sugerida

Abrir el Portal del Origen.

### Certificacion sugerida

Maestros Solares Certificados.

Un camino de activacion para quienes sienten el llamado de facilitar experiencias de conciencia, sostener espacios de integracion y transmitir codigos solares con etica, presencia y claridad.

### Assets recibidos

Zip recibido:

- iso logo tipo Ecos.png
- logo Ecos del Origen.png
- logo Ecos del Origen v2.png
- fondo 1 ecos origen.png
- fondo 2 ecos origen.png
- fondo 3 ecos origen.png

Pendiente:

- Elegir logo final.
- Elegir fondo principal.
- Definir cursos iniciales.
- Definir si Maestros Solares sera curso, certificacion o programa principal.

## Rosas del Linaje de la Madre Cosmica

### Energia

Rosas debe sentirse maternal, femenina, amorosa, sanadora, devocional, luminosa y contenedora.

Palabras clave:

- Madre Cosmica
- medicina de rosas
- sanacion del corazon
- armonia
- paz
- dulzura
- linaje
- contencion
- amor maternal
- sanacion cuantica con rosas
- restauracion del orden interno
- cuerpo, corazon y alma

### Frase base

Medicina de rosas, sanacion del corazon y regreso amoroso a la armonia interior.

### Hero sugerido

Un espacio de amor, rosas y presencia maternal para restaurar la armonia del corazon y recordar la dulzura de tu origen.

### Paleta sugerida

- Rosa suave.
- Blanco calido.
- Dorado.
- Verde medicina.
- Crema luminoso.

### Informacion recibida

Logo:

- Rosas del Linaje de la Madre Cosmica.

Textos base detectados:

- Embajadoras de Rosas del Linaje de la Madre Cosmica.
- Medicina de rosas para formacion de sanadores.
- Procesos personales y grupales para recuperar salud, paz y armonia.
- Sanacion con rosas cuanticas como herramienta para restaurar el orden interno.
- La rosa canaliza una energia suave que reactiva la sanacion y trae coherencia.

Colores de rosas:

- Rosa rosa: amor, armonia, dulzura, humildad.
- Rosa roja: proteccion, fuerza, voluntad, limpieza.
- Rosa blanca: claridad, paz, verdad, pureza, esperanza.
- Rosa amarilla: alegria, voluntad de cambio, abundancia.
- Rosa naranja: gozo, creatividad, energia de vida.
- Rosa lila: transmutacion.
- Rosa dorada: sintesis, gratitud, fe, abundancia.

Terapias detectadas:

- Individuales.
- Familiares.
- De pareja.
- Cierre y apertura de ciclo.
- Armonizacion de espacios.
- Sanacion de animales de compania.
- Ceremonias.
- Meditacion en movimiento.
- Temazcal con rosas.
- Servicios planetarios.
- Talleres.
- Sanando mi relacion con mama.
- Sanando mi relacion con papa.
- Sanando heridas de mi nino interno.
- Sanando mi linaje ancestral.
- Sexualidad y pareja.
- Retornando a mi luz.
- Facilitador de sanacion cuantica con rosas.
- Geometria con rosas.

Pendiente:

- Textos completos.
- Cursos iniciales.
- Definir si sera escuela, certificacion, membresia o terapias.
- Dominio.
- Imagenes finales.

## Antes de copiar codigo

No duplicar la plataforma hasta tener:

- Escuela elegida para primera copia.
- Nombre exacto.
- Logo final.
- Firebase creado.
- Correo base activo.
- Stripe creado o definido como pendiente.
- Resend creado o definido como pendiente.
- Dominio temporal o final.

Recomendacion: crear primero una sola escuela nueva, probarla completa y despues usar esa experiencia para la siguiente.
