---
title: 'Actualizaciones de paquetes'
description: 'Consulte versiones nuevas de sus paquetes y apruébelas para un runner.'
---

**Actualizaciones de paquetes** muestra versiones más recientes de los paquetes de sus repositorios. Repovio no busca
actualizaciones por sí mismo y nunca escribe en un proveedor. De ambas cosas se encarga un [runner](/docs/next/runners)
en su propia red, que abre todas las conexiones.

<a id="review-updates"></a>

## Revisar actualizaciones

Todos los usuarios ven las actualizaciones de los repositorios asignados. Las que corrigen una vulnerabilidad abierta
están marcadas, pero solo para quienes pueden leer las alertas de seguridad del repositorio. Repovio avisa cuando la
última comprobación de un repositorio tiene más de 48 horas.

<a id="approve-updates"></a>

## Aprobar actualizaciones

Los administradores de un repositorio aprueban versiones exactas. Solo se admiten repositorios de GitHub.

1. Seleccione las actualizaciones en la tabla, también de varios repositorios. La selección se conserva al cambiar de
   página o de filtros.
2. Seleccione **Aprobar selección** y compruebe las pull requests previstas: una para las actualizaciones patch y minor
   de cada repositorio y otra para cada actualización major.
3. Confirme el diálogo. Si una parte falla, las actualizaciones afectadas siguen seleccionadas.

<a id="after-the-approval"></a>

## Después de la aprobación

1. El runner crea una pull request con exactamente las versiones aprobadas. Si encuentra otras versiones, no escribe
   nada y la actualización termina.
2. Los workflows del repositorio prueban la pull request. Cuando todas las comprobaciones pasan, el runner fusiona las
   actualizaciones patch y minor. Una actualización major espera a que usted confirme la fusión.
3. Si una comprobación falla, el runner prueba una vez cada regla de reparación configurada. Si no basta, la
   actualización muestra **Necesita ayuda**. Corrija la pull request usted mismo o permita una reparación con IA.

Puede cancelar una actualización en cualquier momento antes de la fusión. Una pull request existente permanece abierta.

<a id="set-up-a-repository"></a>

## Configurar un repositorio

1. El repositorio necesita un workflow que se ejecute para pull requests. Sin comprobaciones correctas, el runner nunca
   fusiona.
2. Como administrador del sistema, abra **Configuración del repositorio** > **Actualizaciones y automatización** y
   active **Permitir actualizaciones en este repositorio**.
3. Asigne el repositorio a un [runner](/docs/next/runners) y siga la
   [guía de los workflows de n8n](https://github.com/repovio/repovio/tree/main/integrations/n8n), disponible en inglés.

<a id="allow-an-ai-repair"></a>

## Permitir una reparación con IA

La IA es opcional y nunca se inicia sola. Un administrador del repositorio puede permitir exactamente un intento por
actualización. Una sesión de programación recibe entonces los archivos de la pull request y los registros de las
comprobaciones fallidas, y solo puede modificar archivos. Después, usted siempre confirma la fusión.

Los archivos y registros se envían al proveedor de modelos que haya configurado. Los registros pueden contener
instrucciones de terceros, así que revise los cambios antes de confirmar la fusión.
