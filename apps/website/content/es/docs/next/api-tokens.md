---
title: 'Tokens de API'
description: 'Permita que otros programas lean datos seleccionados mediante la API REST.'
---

Un token de API permite que otro programa lea datos seleccionados mediante la API REST con su cuenta. Nunca tiene más
derechos que usted. Los clientes MCP necesitan en su lugar un [token MCP](/docs/next/mcp).

<a id="create-a-token"></a>

## Crear un token

1. Abra **Configuración** > **Tokens de API** y seleccione **Crear token**.
2. Introduzca un nombre y seleccione solo los permisos que el programa necesita.
3. Limite el token a repositorios concretos y establezca una caducidad si es posible.
4. Copie el token en el almacén de secretos del programa. Repovio lo muestra una sola vez y solo guarda un hash.

<a id="permissions"></a>

## Permisos

| Permiso                              | Rutas                                                        |
| ------------------------------------ | ------------------------------------------------------------ |
| **Leer repositorios**                | `GET /api/v1/repositories`                                   |
| **Leer incidencias y pull requests** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Leer ejecuciones de flujo**        | `GET /api/v1/workflow-runs`                                  |
| **Leer actualizaciones de paquetes** | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Leer alertas de seguridad**        | `GET /api/v1/security-alerts`                                |

Repovio comprueba sus derechos actuales en cada solicitud. Si pierde el acceso a un repositorio, sus tokens también lo
pierden. Solo los gestores y administradores pueden conceder acceso a las alertas de seguridad, y solo para los
repositorios que gestionan.

Un token para todos los repositorios incluye también los repositorios a los que acceda más adelante. Un token para
repositorios seleccionados nunca abarca más que esa selección.

<a id="use-a-token"></a>

## Usar un token

Envíe el token en la cabecera de autorización:

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

Repovio responde con `401` si el token no es válido o la ruta no acepta tokens, con `403` si falta un permiso y con
`404` si un registro está fuera de los repositorios del token. Un filtro sobre datos que el token no puede leer recibe
la respuesta `400`.

Nunca escriba un token en una URL, un archivo versionado o un registro.

<a id="revoke-a-token"></a>

## Revocar un token

Seleccione **Revocar** junto al token. Deja de funcionar de inmediato. Los administradores también ven y revocan los
tokens de otros usuarios.
