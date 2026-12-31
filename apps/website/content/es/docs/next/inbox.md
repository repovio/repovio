---
title: 'Bandeja de entrada'
description: 'Lea incidencias y pull requests, y apruébelas o rechácelas en un ordenador o un teléfono.'
---

La **Bandeja de entrada** reúne las incidencias y pull requests de sus repositorios que esperan una decisión. El número
de la navegación indica cuántas entradas esperan.

<a id="read-and-decide"></a>

## Leer y decidir

**Por decidir** contiene las entradas nuevas, **En curso** las aprobadas y **Terminados** las completadas y rechazadas.
La lista está agrupada por repositorio. Fíltrela por tipo o repositorio, o recórrala con las teclas de flecha.

Una entrada muestra su descripción, sus comentarios y su historial. En una pull request aparecen primero las ramas y el
estado del workflow. Repovio lee los comentarios del proveedor cuando abre una entrada, por ahora solo en GitHub.

Pueden decidir los gestores del repositorio y los administradores del sistema; los demás usuarios solo pueden leer. Los
tokens de API no pueden decidir. Puede rechazar varias entradas a la vez, pero cada entrada se aprueba por separado.
Seleccione **Deshacer** para revertir una decisión.

<a id="status"></a>

## Estado

**Nuevo** espera su decisión y **Aprobado** significa que aprobó el contenido mostrado. Una entrada con el estado
**Rechazado** sigue abierta en el proveedor. **Hecho** significa que la incidencia se cerró o que la pull request se
fusionó o se cerró.

**Planificado** significa que el plan de un agente espera su decisión, e **En curso** que aprobó el plan. **Fallido**
muestra el motivo de un paso fallido; corrija la causa y seleccione **Volver a iniciar**. Una entrada que se vuelve a
abrir en el proveedor recupera el estado **Nuevo**.

<a id="when-an-approval-expires"></a>

## Cuándo caduca una aprobación

Una aprobación solo vale para el contenido que ha visto. La entrada recupera el estado **Nuevo** cuando:

- cambia el título o la descripción de una incidencia,
- una pull request recibe un commit nuevo u otra rama de destino,
- el usuario que la aprobó ya no puede gestionar el repositorio.

Si el contenido cambia mientras lo lee, Repovio rechaza su decisión y muestra el contenido nuevo.

<a id="what-an-approval-does"></a>

## Qué hace una aprobación

Repovio solo lee de sus proveedores y guarda la aprobación. En repositorios de GitHub, un [runner](/docs/next/runners)
puede actuar: fusiona las pull requests aprobadas o deja que un [agente planifique las incidencias
aprobadas](/docs/next/agent-plans). Ambas opciones están desactivadas de forma predeterminada.

Sobre las pull requests de [actualizaciones de paquetes](/docs/next/package-updates) se decide en la página de la
actualización. La bandeja de entrada enlaza a ella.

<a id="merge-approved-pull-requests"></a>

## Fusionar pull requests aprobadas

Tras su aprobación, el runner espera a que pasen todas las comprobaciones del commit aprobado y después fusiona la pull
request. Nunca fusiona otro commit ni otra rama de destino y no puede eludir la protección de una rama.

No puede aprobar un borrador ni una pull request sin comprobaciones conocidas. Si una comprobación falla o no aparece
ninguna en una hora, la entrada pasa a **Fallido**. Corrija la causa y seleccione **Volver a iniciar**.

Cree un token para el runner con el permiso **Fusionar pull requests aprobadas** y siga la [guía de los workflows de
n8n, en inglés](https://github.com/repovio/repovio/tree/main/integrations/n8n). Después active **Fusionar pull requests
aprobadas** en **Configuración del repositorio** > **Actualizaciones y automatización**. Solo las aprobaciones
posteriores llevan a una fusión.

<a id="show-the-status-as-labels"></a>

## Mostrar el estado como etiquetas

Un [runner](/docs/next/runners) puede mostrar el estado como etiqueta en repositorios de GitHub. Está desactivado de
forma predeterminada. Las etiquetas solo muestran el estado: si las cambia en el proveedor, el estado en Repovio no
cambia.

1. Cree un token para el runner con el permiso **Establecer etiquetas de estado** y siga la
   [guía de los workflows de n8n, en inglés](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. Como administrador del sistema, abra **Configuración del repositorio** > **Actualizaciones y automatización** y
   active **Mostrar el estado como etiqueta**.
3. Si lo necesita, cambie los nombres de las etiquetas en **Configuración** > **Sistema**. Un nombre vacío no asigna
   ninguna etiqueta. El runner solo acepta nombres con su prefijo configurado, `repovio-` de forma predeterminada.

Solo los cambios de estado posteriores asignan una etiqueta. Tras varios cambios rápidos, el runner asigna solo el
último estado.
