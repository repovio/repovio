---
title: 'Canales de notificación'
description: 'Cree destinos de notificación globales, suscríbase a eventos y pruebe la entrega.'
---

<a id="access-and-channel-list"></a>

## Acceso y lista de canales

Abra **Operaciones → Notificaciones → Canales**. Los canales son la configuración global Repovio, no la configuración
del administrador propiedad del repositorio. Los administradores del sistema crean, editan, prueban,
habilitan/deshabilitan y eliminan canales. El estado de administrador del repositorio no otorga administración del
canal. La tabla muestra el nombre, el tipo, los metadatos de destino seguro, los eventos suscritos, el estado habilitado
y la hora de actualización; utilice filtros de tipo/habilitados, clasificación, controles de columnas y paginación.

<a id="create-a-destination"></a>

## Crear un destino

El diálogo de creación y edición tiene cuatro pasos: **Nombre y tipo**, **Destino**, **Eventos** y **Vista previa y revisión**.
Defina nombre, tipo y activación, configure el destino, elija eventos y filtros y revise el resumen y la vista previa
opcional de workflows antes de guardar. Atrás/Siguiente conserva el borrador. Las credenciales del destino se ocultan
en el resumen.

Elija **Agregar canal**, ingrese un nombre, seleccione un tipo y configure el destino:

- **Correo electrónico:** Host/puerto SMTP, seguridad de transporte, remitente, autenticación opcional y destinatarios.
- **Gotify:** URL del servidor, token de aplicación y prioridad.
- **ntfy:** servidor, tema, autenticación/token opcional y prioridad.
- **Discord:** destino del webhook.
- **Telegram:** token del bot y chat; consulte [Configurar Telegram](#set-up-telegram).
- **URL Apprise personalizada:** una URL de servicio Apprise compatible.
- **Notificaciones push del navegador:** usuarios destinatarios; cada destinatario debe habilitar
  [su dispositivo](/docs/next/browser-push).

Configure [suscripciones a eventos y vista previa](/docs/next/notification-rules) en el mismo cuadro de diálogo. Guarde
y espere la solicitud antes de cerrar. Fallos de validación o guardado dejan el formulario disponible para su
corrección.

<a id="choose-immediate-messages-or-digests"></a>

## Elegir mensajes inmediatos o resúmenes

En el primer paso, **Entrega** determina cuándo envía un canal sus eventos:

- **Inmediata** envía un mensaje por evento. Es el valor predeterminado, también para los canales existentes.
- **Resumen cada hora** reúne eventos y envía un mensaje en la siguiente hora en punto.
- **Resumen diario** reúne eventos y envía un mensaje a las 8:00, hora del servidor.

Un resumen agrupa sus eventos por repositorio y enlaza cada uno. También muestra cuántas entradas de la [bandeja de
entrada](/docs/next/inbox) de esos repositorios esperan una decisión. Repovio no envía resúmenes sin eventos nuevos y
acorta los largos. Un resumen fallido se vuelve a enviar completo, pero nunca después de una entrega correcta.

Las alertas de seguridad abiertas pueden saltarse el resumen. **Enviar de inmediato desde la gravedad** fija la gravedad
mínima que Repovio envía de inmediato. El valor predeterminado es **Alta o superior**; con **Nunca** todas las alertas
quedan en el resumen. Los secretos expuestos sin gravedad cuentan como alta.

Un cambio del modo de entrega se aplica a los eventos nuevos. Los que ya esperan se envían con su resumen.

La zona horaria del servidor de la API determina el resumen diario. Las imágenes de Docker usan UTC. Para cambiarla,
defina `TZ` en `.env`, por ejemplo `TZ=Europe/Berlin`, y vuelva a crear el contenedor de la API.

<a id="set-up-telegram"></a>

## Configurar Telegram

1. Cree un bot con [@BotFather](https://t.me/BotFather) en Telegram y copie su token.
2. Envíe un mensaje al bot o añádalo al grupo o canal que recibirá las notificaciones.
3. Añada un canal del tipo **Telegram**. Introduzca el token en **Token del bot** y el ID numérico o el `@name` de un
   canal público en **ID del chat**. Los ID de grupos y canales son negativos.
4. Guarde el canal y envíe una notificación de prueba desde la lista.

Después del paso 2, la respuesta de `https://api.telegram.org/bot<token>/getUpdates` contiene el ID numérico del chat.
No comparta nunca esta dirección, porque contiene el token.

<a id="edit-test-and-remove"></a>

## Editar, probar y eliminar

El destino está cifrado en reposo. Puede guardarlo, pero no puede volver a leerlo. La edición conserva sus credenciales
almacenadas a menos que se seleccione **Reemplazar configuración de destino**. El tipo de canal no se puede cambiar; En
su lugar, cree un nuevo canal. Un canal migrado marcado**Requiere reconfiguración** no se puede volver a habilitar hasta
que se reemplace su destino. Los canales de notificaciones push del navegador utilizan suscripciones de usuarios y
rechazan un secreto de destino de transporte.

Utilice la acción de prueba de fila para enviar una notificación real al destino configurado; no modifica los datos del
proveedor. Revise el resultado en [Historial de entrega](/docs/next/notification-history). Deshabilite un canal para
pausar la entrega o elimínelo cuando ya no sea necesario. La eliminación se ejecuta inmediatamente. Nunca pegue
credenciales en capturas de pantalla o informes de soporte.

El correo electrónico, Gotify, ntfy, Discord, Telegram y los destinos personalizados utilizan la CLI Apprise incluida en
la API; No se requiere un servidor Apprise independiente. Si falla una solicitud, vuelva a intentarlo después de la
recuperación de la API. Una lista vacía significa que ningún canal configurado visible coincide con los filtros; borrar
los filtros o crear un canal. Los detalles del error de entrega solo contienen errores desinfectados.

<a id="find-out-why-a-delivery-failed"></a>

## Averiguar por qué falló una entrega

Una prueba fallida muestra el motivo y qué comprobar. El [historial de entregas](/docs/next/notification-history)
contiene el mismo motivo, seguido del código de estado del servicio si devolvió uno.

Repovio nunca guarda ni registra la salida completa de un servicio, porque puede contener credenciales.
