---
title: 'Planes de agentes'
description: 'Deje que un agente planifique las incidencias aprobadas, revise sus planes y cambie sus prompts.'
---

Un agente en su propia red puede elaborar un plan para una incidencia aprobada de GitHub. Usted lee el plan en la
[bandeja de entrada](/docs/next/inbox) y decide cómo continuar. Está desactivado de forma predeterminada.

<a id="from-the-issue-to-the-plan"></a>

## De la incidencia al plan

1. Seleccione **Aprobar y crear plan** en una incidencia. El runner inicia el agente con el título y la descripción que
   aprobó.
2. El agente trabaja en una copia aislada del repositorio. El runner comprueba el resultado, guarda los archivos
   modificados en una rama nueva y publica el resumen como comentario en la incidencia. La entrada pasa a
   **Planificado**.
3. Lea el plan. Seleccione **Solicitar cambios** y descríbalos para continuar el mismo chat. Cada respuesta es una
   revisión nueva.
4. Seleccione **Aprobar plan**. El agente todavía no implementa el plan. Hágalo usted mismo, por ejemplo en la rama.

Si retira la aprobación, o si el título o la descripción cambian mientras el agente trabaja, el runner detiene el agente
y no publica nada.

<a id="set-up-agent-plans"></a>

## Configurar los planes de agentes

1. Cree un token para el runner con el permiso **Trabajar en incidencias aprobadas con un agente** y siga la [guía de
   los workflows de n8n, en inglés](https://github.com/repovio/repovio/tree/main/integrations/n8n). Limite antes los
   workflows que se inician con cada push, porque ejecutarían archivos escritos por el agente.
2. En **Configuración del repositorio** > **Actualizaciones y automatización**, elija el agente e introduzca su proyecto
   en **Agente de programación**. Introduzca un nombre, nunca una ruta. El runner decide qué programa y qué directorio
   le corresponden.
3. Active **Dejar que un agente planifique las incidencias aprobadas** en la misma pestaña y elija un límite de tiempo.
   Se aplica el valor más bajo entre este límite y el del runner.

<a id="change-the-prompts"></a>

## Cambiar los prompts

Los administradores del sistema cambian los prompts de todos los repositorios en **Configuración** > **Prompts**, y los
de un repositorio en **Configuración del repositorio** > **Actualizaciones y automatización**. Los gestores encuentran
**Prompts para agentes** en la página de su repositorio. Un prompt modificado solo se aplica a tareas nuevas.

Un prompt puede contener estos marcadores:

| Marcador           | Se sustituye por                                             |
| ------------------ | ------------------------------------------------------------ |
| `{{issue.number}}` | Número de la incidencia                                      |
| `{{issue.title}}`  | Título en el momento de la aprobación                        |
| `{{issue.body}}`   | Descripción en el momento de la aprobación                   |
| `{{issue.url}}`    | Dirección de la incidencia                                   |
| `{{repository}}`   | Propietario y nombre del repositorio                         |
| `{{branch}}`       | Rama que Repovio eligió para la incidencia                   |
| `{{feedback}}`     | Su comentario, solo en el prompt para solicitudes de cambios |

El prompt de un plan debe contener la descripción, y el de las solicitudes de cambios, su comentario. **Vista previa**
muestra el resultado con una incidencia de ejemplo. **Restablecer** elimina su cambio.

<a id="if-a-plan-fails"></a>

## Si un plan falla

La entrada muestra el motivo. **Volver a iniciar** continúa el mismo chat.

- El runner rechaza un paso cuando su propia configuración no permite el repositorio o el proyecto, o cuando el agente
  modificó un archivo protegido, como un workflow.
- Si alguien hizo push a la rama del agente, rechace la entrada, retire el rechazo y apruébela de nuevo. El agente
  empieza entonces en una rama nueva.
- Si el agente no entregó ningún resultado, lea el chat con el ID indicado. Solo se puede abrir en su red local.

<a id="security"></a>

## Seguridad

Es posible que cualquiera pueda escribir una incidencia. Repovio marca su título y su descripción como texto de
terceros, y los comentarios nunca se envían al agente. Lea una incidencia por completo antes de aprobarla.

El agente no tiene acceso a GitHub ni a Repovio, pero puede leer la clave de su proveedor de modelos y enviar datos a
los hosts permitidos. Lea los archivos modificados antes de usar una rama.
