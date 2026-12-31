---
title: 'búsqueda global'
description: 'Encuentre páginas, acciones, repositorios, issues, pull requests y ejecuciones de flujos de trabajo.'
---

<a id="search-the-installation"></a>

## Buscar la instalación

Abra la búsqueda en la barra de la aplicación o pulse `Ctrl+K`, `Cmd+K` o `/`. Sin texto, muestra las páginas y acciones que su cuenta puede usar. A partir de dos caracteres, también encuentra repositorios, issues, pull requests y ejecuciones de flujos de trabajo. Los administradores del sistema también encuentran cuentas de proveedor.

- Introduzca un número como `264` o `#264` para ver primero los issues y pull requests con ese número.
- Muévase con las teclas de flecha, abra un resultado con `Enter` y cierre la búsqueda con `Escape`. Las ejecuciones se abren en el proveedor.
- Las acciones añaden repositorios, una cuenta de proveedor o un canal de notificaciones, cambian el modo de color o el idioma, abren la ayuda, el manual o los atajos de teclado y cierran la sesión.

Si no se puede cargar un grupo, los demás resultados siguen visibles. Seleccione **Reintentar** en ese grupo. La búsqueda solo usa datos que Repovio ya ha sincronizado.

<a id="access-and-failure-states"></a>

## Estados de acceso y fallo

La búsqueda de recursos utiliza los permisos del repositorio del usuario actual. Los resultados de la cuenta de
proveedor están limitados a los administradores. La falta de resultados puede significar una consulta breve, no hay
registros retenidos coincidentes o una membresía insuficiente. Pruebe con un nombre más específico e inspeccione el
repositorio/trabajo si faltan datos sincronizados. La carga se muestra mientras se ejecuta una consulta. En caso de
error de solicitud, vuelva a intentar la consulta después de que se recupere la conectividad API. La búsqueda nunca
revela tokens de proveedores ni credenciales de notificación.
