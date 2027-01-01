---
title: 'Runners'
description: 'Registre programas de su propia red y asígneles repositorios.'
---

Un runner es un programa de su propia red que trabaja en los repositorios asignados. Inicia él mismo cada conexión y
nunca recibe las credenciales de sus cuentas de proveedor.

Con el permiso adecuado, un runner informa de los paquetes y aplica las
[actualizaciones de paquetes](/docs/next/package-updates) que usted aprueba. Otros tipos de trabajos llegarán en
versiones posteriores.

<a id="add-a-runner"></a>

## Añadir un runner

1. Como administrador del sistema, abra **Configuración** > **Runners** y seleccione **Añadir runner**.
2. Introduzca un nombre. Al principio, el runner no tiene repositorios.
3. Cree un token con los permisos necesarios y cópielo en el almacén de secretos del runner. Puede añadir más tokens
   después con **Crear token**.

<a id="assign-a-runner"></a>

## Asignar un runner a un repositorio

1. Como administrador del sistema, abra el repositorio y seleccione **Configuración del repositorio** >
   **Actualizaciones y automatización**.
2. Seleccione el runner en **Runner** y, a continuación, **Guardar runner**. **Sin runner** elimina la asignación.

Un repositorio puede tener como máximo un runner. Si cambia o elimina la asignación, el runner anterior pierde de
inmediato el acceso a este repositorio. El trabajo que ya había empezado se ofrece al nuevo runner al cabo de diez
minutos como máximo.

Si un token está limitado a repositorios seleccionados, no abarca los que asigne más tarde. Cree un token nuevo para
ellos.

<a id="token-permissions"></a>

## Permisos del token

Los tokens de un runner ofrecen los permisos **Informar de paquetes y aplicar actualizaciones aprobadas**, **Establecer
etiquetas de estado**, **Fusionar pull requests aprobadas** y **Trabajar en incidencias aprobadas con un agente**. El
primer permiso incluye también los datos de paquetes y los trabajos de actualización. El segundo permiso incluye las
tareas de etiquetas de la [bandeja de entrada](/docs/next/inbox). Los dos últimos permisos incluyen las fusiones y los
[planes de agentes](/docs/next/agent-plans). El token abarca solo los repositorios asignados al runner.

Un token depende de la cuenta que lo creó. Deja de funcionar si esa cuenta se elimina o pierde el rol de administrador.

<a id="connect-a-runner"></a>

## Conectar un runner

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

La respuesta contiene el identificador, el proveedor, la dirección, el propietario y el nombre de cada repositorio
activado. Repovio muestra la hora del último contacto en la lista de runners.

<a id="revoke-a-runner"></a>

## Revocar un runner

Seleccione **Revocar** junto al runner. Todos sus tokens dejan de funcionar de inmediato y sus repositorios quedan
disponibles para otro runner.
