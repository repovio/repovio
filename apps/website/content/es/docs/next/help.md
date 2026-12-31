---
title: 'Ayuda y guías'
description: 'Reproduzca guías breves en las páginas de Repovio y configure el primer repositorio.'
---

<a id="open-the-help"></a>

## Abrir la ayuda

Abra el menú de usuario y seleccione **Ayuda**. Los [ajustes](/docs/next/settings) y la [búsqueda](/docs/next/search) contienen la misma entrada. Solo ve guías de páginas que su rol puede abrir.

<a id="guides"></a>

## Reproducir una guía

Seleccione una guía en la ayuda. Repovio abre la página correspondiente, resalta las funciones más importantes y las explica. Una guía nunca cambia nada por sí misma.

- **Siguiente** y **Atrás** recorren los pasos. **Omitir** o `Escape` termina la guía.
- El icono del libro abre la sección correspondiente de este manual en una pestaña nueva.
- Se omiten los pasos sobre algo que no está en la página, como la entrada de una lista vacía.

La ayuda muestra si una guía es nueva, está terminada, omitida o actualizada. Repovio lo guarda en su cuenta, así que se aplica a todos sus dispositivos.

Una guía nueva empieza sola en la primera visita a su página, pero no mientras haya un diálogo abierto o cambios sin guardar. Para evitarlo, desactive **Mostrar las guías automáticamente** en la ayuda. Para ver todas las guías de nuevo, seleccione **Mostrar todas las guías de nuevo**.

<a id="first-repository"></a>

## Configurar el primer repositorio

En una instalación vacía, la guía de configuración empieza para los administradores del sistema. Espera hasta que se complete cada paso:

1. Conecte una [cuenta de proveedor](/docs/next/provider-accounts).
2. Añada un [repositorio](/docs/next/repositories).
3. Guarde un [secreto de webhook](/docs/next/provider-webhooks) en Repovio.
4. Cree usted mismo el webhook en el proveedor, porque Repovio solo lee de los proveedores.
5. Espere la primera entrega.

Puede salir de la guía en cualquier momento y continuar en el primer paso pendiente desde la ayuda, la búsqueda o **Configuración → Sistema**. También puede continuar sin webhook o sin esperar la entrega.

<a id="guide-problems"></a>

## Resolver problemas

- **No se puede seleccionar una guía:** Explica una sola entrada, como un repositorio. Está disponible en cuanto pueda acceder a una.
- **Ninguna guía empieza sola:** **Mostrar las guías automáticamente** está desactivado, o ya terminó u omitió la guía de esa página. Siempre puede reproducirla desde la ayuda.
- **La guía de configuración espera la primera entrega:** Ejecute un flujo de trabajo en el proveedor. Si no llega nada, compruebe la dirección pública, el secreto y el evento del webhook.
