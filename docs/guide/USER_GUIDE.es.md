# RPBD INSIGHT – Guía del usuario

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Todos los ejemplos utilizan datos sintéticos._

## Para qué sirve la herramienta {#purpose}

Los salarios pueden subir en conjunto sin que las distancias entre ellos cambien de la misma manera. RPBD INSIGHT le ayuda a examinar las estructuras retributivas dentro de grupos de puestos comparables, seguir su evolución a lo largo de varios años y calcular ajustes salariales hipotéticos antes de tomar cualquier decisión.

La herramienta compara la distancia entre el salario más bajo y el más alto de un grupo con el nivel salarial típico del grupo, la mediana. Esta relación es la **Relative Pay Band Development (RPBD)** según Logara (2026).

RPBD INSIGHT está pensada para profesionales de RR. HH., especialistas en compensación, responsables de equipo e investigadores. Su uso es gratuito y funciona por completo en su navegador. RPBD INSIGHT es software de código abierto: el código fuente se publica bajo la licencia MIT y esta guía bajo CC BY 4.0 (página **Licencias**).

> Los resultados son puntos de partida para una revisión profesional. No evalúan la equidad retributiva, la discriminación ni el cumplimiento legal, y no recomiendan salarios individuales.

## Empezar en cinco minutos {#start}

1. **Abra la herramienta.** Abra el sitio web o el archivo sin conexión `RPBD_INSIGHT.html`. La primera vez la interfaz aparece en inglés; elija otro idioma en la cabecera. El navegador solo recuerda esta elección.
2. **Cargue los datos de demostración.** En la página de inicio elija **Cargar datos de demostración**. La demo contiene cuatro grupos de comparación sintéticos de 2022 a 2026 con altas y bajas, un valor atípico, un hueco en los datos y una ruptura estructural.
3. **Resumen.** Cada grupo de comparación aparece como una pila de capas, una por año. Cuanto más ancha es una capa, mayor es la dispersión relativa.
4. **Análisis.** Seleccione grupos y un periodo. Compare la RPBD, la mediana y el rango, y lea la interpretación bajo los gráficos.
5. **Simulación.** Cree un escenario, por ejemplo el mismo importe para todos, y compárelo con el año real. Los datos reales no cambian.
6. **Informes.** Cree una publicación y consulte la vista de comunicación protegida, que solo muestra resultados filtrados y redondeados.

Los signos de interrogación junto a los indicadores y funciones abren la **RPBD GUIDE** con explicaciones breves. La página **Método** contiene la fórmula, las extensiones, los límites y el glosario.

## Entender la RPBD con un ejemplo {#example}

Un grupo de comparación tiene tres personas. Al año siguiente, cada una gana 10.000 € más. El rango absoluto se mantiene, pero su relación con la mediana disminuye.

| Indicador | 2025 | 2026 |
|---|---|---|
| Mínimo | 40.000 € | 50.000 € |
| Mediana | 50.000 € | 60.000 € |
| Máximo | 60.000 € | 70.000 € |
| Rango (máx. − mín.) | 20.000 € | 20.000 € |
| RPBD | 40,0 % | 33,3 % |

RPBD = (máximo − mínimo) / mediana. En 2025 el rango de 20.000 € es exactamente el 40 % de la mediana; en 2026 el mismo rango es solo el 33,3 % de una mediana más alta. La RPBD baja unos 6,7 puntos porcentuales (p. p.), aunque ninguna distancia absoluta se ha reducido.

La diferencia entre dos valores de RPBD se expresa en puntos porcentuales: de 40,0 % a 33,3 % son unos −6,7 p. p., no un −6,7 % relativo.

| Clasificación | Qué describe |
|---|---|
| Convergencia | La RPBD disminuye más que la tolerancia. |
| Estable | La variación está dentro de la tolerancia (por defecto ±1 p. p.). |
| Divergencia | La RPBD aumenta más que la tolerancia. |

> Una RPBD más baja significa una dispersión menor en relación con la mediana. No significa que la retribución se haya vuelto más justa, y «estable» no significa que los salarios no hayan cambiado.

## Preparar los datos {#data}

Defina primero un grupo de comparación justificable, por ejemplo personas con tareas y niveles de responsabilidad comparables. Un departamento de la organización no es automáticamente un grupo de comparación adecuado. Documente sus criterios, sobre todo si los puestos o las definiciones de grupo cambian con el tiempo.

| Columna (EN / DE) | Contenido |
|---|---|
| Group / Gruppe | Grupo de comparación, por ejemplo A o Desarrollo de software. |
| Employee ID / Mitarbeiter-ID | Seudónimo estable, por ejemplo P001. Sin nombres. |
| Year / Jahr | Año natural de 2000 a 2100. |
| Base pay / Grundgehalt | Importe anual comparable a jornada completa en euros, mayor que 0. |
| Allowances / Zulagen | Importe anual en euros; 0 significa ninguno; vacío significa desconocido. |
| Group ID / Gruppen-ID (opcional) | Clave de grupo estable, independiente del nombre del grupo. |

Ejemplo en formato largo (una fila por persona, grupo y año, valores sintéticos):

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Utilice exactamente una fila por persona, grupo y año. Se reconocen los encabezados de columna en inglés y en alemán.
- Elija el modo de ID que corresponda a sus seudónimos: **único en todos los grupos** (recomendado; así se detectan solapamientos entre grupos) o **único por grupo**.
- En Excel, dé formato de texto a las celdas de ID, sobre todo si hay ceros a la izquierda.
- Utilice la misma moneda, la misma base anual y equivalentes a jornada completa comparables. La herramienta no convierte jornadas parciales, años incompletos ni monedas.
- Introduzca solo los datos que necesite. Las plantillas de entrada sintéticas (XLSX, CSV y datos agregados) forman parte del paquete sin conexión (carpeta `templates/`), que puede descargar en la parte superior de esta página.

## Importación, introducción manual y datos agregados {#import}

### Importar un archivo

1. Elija **Datos → Importar** (o **Importar datos** en la página de inicio). Se admiten archivos CSV y XLSX; si un libro tiene varias hojas, seleccione la pertinente.
2. Compruebe y confirme el formato numérico del archivo (por ejemplo 1.234,56 o 1,234.56) y el modo de ID. El formato numérico del archivo es independiente del idioma de la interfaz.
3. Lea todos los errores y avisos de la vista previa. Los errores deben corregirse. Los avisos son motivos para revisar, no una confirmación de que los datos son correctos.
4. Decida si sustituye o combina los datos existentes, compruebe el efecto y confirme.

Los archivos están limitados a 10 MiB y 50.000 filas de datos. El archivo de origen nunca se modifica. Se rechazan fórmulas, observaciones duplicadas, importes no válidos y determinadas estructuras de archivo problemáticas; exporte antes los resultados de las fórmulas como valores. La lectura se ha comprobado con archivos sintéticos escritos por RPBD INSIGHT y por LibreOffice; los archivos de otros programas de hojas de cálculo no se han verificado.

### Introducir y editar manualmente

En **Datos → Introducir y editar** puede añadir o modificar observaciones. Los cambios se guardan primero como borrador: puede deshacer pasos concretos, descartar el borrador o aplicar todos los cambios de forma expresa.

En **Datos → Grupos de comparación** puede mantener las denominaciones y descripciones de los grupos y marcar años de ruptura estructural. Una ruptura estructural es un cambio en la definición del grupo que limita las comparaciones a través de ese año.

### Solo datos agregados

Si solo dispone de resúmenes, elija **Introducir datos agregados** en la página de inicio. Para cada grupo, año y base retributiva, introduzca el número de personas, el mínimo, la mediana y el máximo. La herramienta calcula a partir de ellos la RPBD y las variaciones respecto al año anterior. Las cohortes fijas, el indicador de cuantiles y la simulación no están disponibles con datos agregados, porque se desconoce la composición de los grupos.

## Archivos de proyecto {#project}

En **Datos → Archivo de proyecto** guarda el estado confirmado del proyecto como archivo `.json`: datos, denominaciones de grupo, ajustes, escenarios guardados y el registro de publicaciones. Confirme antes el aviso de confidencialidad. El archivo contiene datos retributivos individuales y no está cifrado; guárdelo solo en un lugar autorizado.

**Elegir archivo de proyecto** abre un proyecto guardado. El archivo se comprueba por completo antes de sustituir el estado de trabajo actual. Los archivos de proyecto de versiones anteriores se convierten; la herramienta indica si un archivo no contenía registro de publicaciones.

**Ajustes → Eliminar todo** borra de la memoria datos, borradores, escenarios, resultados y ajustes. No afecta a los archivos ya descargados o compartidos.

## Base retributiva, cohorte y tolerancia {#settings}

Los ajustes de análisis se aplican a todas las vistas y se guardan con el archivo de proyecto.

| Ajuste | Significado |
|---|---|
| Salario base (BASE) | Solo el salario base. Los complementos desconocidos no influyen. |
| Retribución total (TOTAL) | Salario base más complementos conocidos. Por defecto, los complementos desconocidos bloquean el valor; alternativamente, pueden excluirse las filas con complementos desconocidos, lo que se indica. |
| Cohorte dinámica | Cada año, todas las personas observadas con valores válidos en ese año. |
| Cohorte fija | Solo las personas con valores válidos en todos los años del periodo. |
| Tolerancia ε | Umbral para la clasificación, por defecto ±1 p. p.; 0 corresponde al artículo. No es una prueba de significación. |

## La RPBD y el indicador experimental de cuantiles {#indicators}

La RPBD se calcula de forma exacta como fracción a partir de los valores en céntimos y solo se redondea para mostrarla (un decimal). Se necesitan al menos dos valores válidos y una mediana positiva.

**RPBD_Q (experimental)** sustituye el mínimo y el máximo por los percentiles 10 y 90: RPBD_Q = (P90 − P10) / mediana, con interpolación lineal (Hyndman y Fan, tipo 7). Está disponible a partir de diez observaciones válidas en la cohorte dinámica y siempre se señala como experimental. RPBD_Q nunca es mayor que la RPBD. Sirve de control: si ambas evolucionan de forma distinta, los extremos de la distribución pueden influir. No sustituye a la RPBD; la interpretación se basa siempre en la RPBD original.

## Rango absoluto y relativo {#range}

El **rango absoluto** es el máximo menos el mínimo en euros. El **rango relativo** es la RPBD: el mismo rango en relación con la mediana. Ambos responden a preguntas distintas; por eso la vista confidencial de analista muestra los dos.

La **banda normalizada** muestra el mínimo y el máximo como porcentaje de la mediana (mediana = 100 %). Se muestra por defecto cuando está disponible y puede desactivarse.

El efecto de un aumento depende de su forma:

| Situación de partida | Escenario | RPBD |
|---|---|---|
| 50.000 € y 70.000 € | Real | 33,3 % |
| 50.000 € y 70.000 € | +10 %: 55.000 € / 77.000 € | 33,3 % |
| 50.000 € y 70.000 € | +5.000 €: 55.000 € / 75.000 € | 30,8 % |

Un aumento porcentual de toda la retribución considerada deja la RPBD prácticamente igual (salvo el redondeo a céntimos). Un importe fijo eleva la mediana mientras el rango se mantiene, por lo que la RPBD baja.

## Cohorte dinámica y cohorte fija {#cohorts}

La **cohorte dinámica** describe el grupo tal como era realmente cada año, incluidas altas y bajas. Por ello, los cambios también pueden deberse a una composición diferente.

La **cohorte fija** sigue solo a las personas presentes con valores válidos en todos los años del periodo seleccionado. Muestra cómo ha evolucionado la retribución de las mismas personas. Tenga en cuenta la cobertura: si solo quedan unas pocas personas, el resultado dice poco sobre todo el grupo. La cohorte fija necesita al menos dos años y no está disponible con datos agregados.

## Leer los gráficos {#charts}

- **Resumen (capas):** una capa por año; la anchura es la RPBD. Los años que faltan siguen visibles como huecos.
- **RPBD por año:** la evolución en el tiempo; los huecos no se rellenan.
- **Variación respecto al año anterior:** la diferencia con el año natural inmediatamente anterior; nunca a través de un hueco.
- **Δ de intervalo:** para un periodo de varios años, la variación entre el primer y el último año. La variación por año es esa diferencia dividida entre el número de años. Una variación acumulada de cero puede ocultar pasos en sentido contrario.
- **Banda normalizada:** mínimo y máximo en relación con la mediana (= 100 %).
- **Cohorte dinámica y fija:** ambas cohortes lado a lado, cada una con el número de personas.
- **Tabla de resultados** y **resumen en palabras:** todos los valores de los gráficos como texto, para comprobarlos y para lectores de pantalla.

## Simulación {#simulation}

La simulación muestra cómo podrían afectar a un grupo de comparación ajustes salariales o nuevas contrataciones hipotéticos. Es un cálculo de modelo, no una previsión ni una decisión salarial.

1. Abra **Simulación** y elija **Nuevo escenario**. Póngale un nombre claro y seleccione un año real y los grupos de comparación.
2. Elija un aumento del salario base en porcentaje (0,01 a 100) o como importe por persona y año, igual para todos los grupos o distinto por grupo. No se contemplan reducciones salariales.
3. Si es necesario, añada nuevas contrataciones hipotéticas con grupo, salario base y complementos. Se añaden después del ajuste y no se ajustan.
4. Los complementos de las personas existentes no cambian; los complementos vacíos siguen siendo desconocidos.
5. Compare el año real y el escenario: mediana, rango, RPBD, variación en puntos porcentuales, el indicador de cuantiles cuando esté disponible y el importe modelo normalizado a ETC.
6. Guarde o descarte el escenario de forma expresa. Para conservarlo después de cerrar el navegador, guarde también el archivo de proyecto.

El importe modelo normalizado a ETC es la suma de importes anuales comparables a jornada completa. No es un coste de personal real ni un presupuesto. Si cambian los datos reales, un escenario guardado se marca como basado en una referencia desactualizada; solo se recalcula cuando usted vuelve a vincularlo expresamente.

## Interpretación y RPBD GUIDE {#interpretation}

Bajo el análisis y la simulación, una interpretación basada en reglas explica el resultado en lenguaje claro. Distingue cuatro tipos de afirmación: **observación**, **relación aritmética**, **explicación posible** y **limitación**. Despliegue una entrada para ver los valores en los que se basa.

Las explicaciones posibles son hipótesis que deben comprobarse con conocimiento de la organización, no causas demostradas. Revise la calidad de los datos, la asignación a grupos y las rupturas estructurales. No interviene ninguna IA: los textos siguen reglas fijas y versionadas, descritas en la documentación del método.

## Publicaciones, vista de comunicación e informes {#reports}

La vista de analista es confidencial: muestra valores sin redondear, tamaños de grupo e importes, también de grupos pequeños. Todo lo que se vaya a compartir se crea a partir de una **publicación**.

### Crear una publicación

Abra **Informes → Publicación** y establezca:

- el periodo (como máximo 10 años) y los grupos;
- el tamaño mínimo k por grupo y año (al menos 10; solo puede aumentarse);
- la tolerancia en puntos porcentuales enteros;
- para cada grupo exactamente una vista (cohorte dinámica o fija); queda fijada con la primera publicación del grupo;
- la confirmación de que las denominaciones de grupo no contienen información personal ni confidencial; de lo contrario se muestran códigos neutros;
- con datos agregados, la confirmación de que se han comprobado la comparabilidad y los tamaños de grupo.

El filtro de privacidad decide entonces qué valores pueden mostrarse, los redondea (RPBD al 1 %, variaciones a 1 p. p.) y anota la publicación en el registro de publicaciones.

### Vista de comunicación

**Informes → Vista de comunicación** solo muestra los valores de la publicación actual, con notas sobre el redondeo y sobre lo que significa «no publicado». Los valores no publicados no son ni 0 ni «sin cambios». La vista no es una barrera de acceso: quien pueda manejar la aplicación también puede abrir la vista de analista. Solo deben compartirse los archivos generados, nunca la aplicación abierta.

### Informes y exportaciones

**Informes → Informes y exportaciones** genera archivos localmente a partir de la vista previa, sin datos ocultos, metadatos ni fórmulas:

- archivo HTML, tablas en CSV, tablas en XLSX, gráficos en PNG e **Imprimir o guardar como PDF**;
- **Informe protegido** (de la publicación): destinado a compartirse;
- **Informe de analista (confidencial)**: valores sin redondear, tamaños de grupo e importes; solo para personas autorizadas;
- **Exportación de datos en bruto (confidencial)**: todos los datos individuales; solo tras una confirmación aparte.

Cada archivo indica si es protegido o confidencial. La persona responsable decide si se comparte; los archivos ya compartidos no pueden recuperarse.

## Mecanismos de privacidad y registro de publicaciones {#privacy}

- **Tratamiento local:** todos los cálculos se realizan en su navegador. La aplicación no transmite datos, no usa telemetría y no carga recursos externos. El navegador solo guarda su elección de idioma.
- **Filtro de privacidad:** en las salidas protegidas suprime grupos y años por debajo del tamaño mínimo, valores a partir de los cuales podrían deducirse otros valores, pequeños cambios de composición, comparaciones a través de rupturas estructurales y, con ID únicos en todos los grupos, valores que revelarían a personas mediante grupos casi idénticos.
- **Registro de publicaciones:** cada publicación se anota en el proyecto y se guarda con el archivo de proyecto. Las nuevas publicaciones se comprueban junto con todas las publicaciones anteriores del proyecto, para que las combinaciones no revelen valores protegidos. Si un grupo quedó comprometido por publicaciones anteriores, no se publican más valores de ese grupo.
- **Límites:** el registro solo conoce las publicaciones de este proyecto. Las publicaciones de otros archivos de proyecto, la información externa y los informes ya compartidos pueden seguir permitiendo deducciones. La protección es una regla del producto, no una garantía de anonimato.

## AI Advisor: crear un prompt {#advisor}

El **AI Advisor** crea un prompt de texto para un asistente de IA externo de su elección. No hay conexión con ningún servicio de IA ni clave de API.

1. **Seleccionar resultados:** solo se usan valores de la publicación actual; los grupos aparecen como códigos neutros. Sin publicación, solo es posible un prompt general sobre el método sin datos del proyecto.
2. **Revisar el prompt:** se muestra el texto completo con su longitud y versión. No se ha enviado nada.
3. **Compartir bajo su propia responsabilidad:** el prompt solo sale de la aplicación si usted lo copia. Un servicio de IA lo trata según sus propias condiciones. Compruebe antes si está permitido compartirlo. Las respuestas de la IA no están verificadas y no son resultados de RPBD INSIGHT.

## Límites del método {#limits}

- La RPBD depende de solo tres valores por grupo y año: mínimo, mediana y máximo. Salarios inusuales aislados en los extremos pueden modificarla mucho.
- Describe la dispersión, no sus causas ni su adecuación. No es una medida de equidad, discriminación ni cumplimiento legal.
- Los grupos pequeños dan resultados inestables; el análisis señala los grupos con menos de diez personas.
- Los cambios de composición, la jornada parcial, los años incompletos y los distintos componentes retributivos afectan a la comparabilidad.
- La tolerancia es una convención, no una prueba estadística. Las simulaciones son hipotéticas.

## Uso sin conexión y versión alojada {#offline}

El sitio web alojado y el archivo sin conexión contienen la misma aplicación. El archivo sin conexión `RPBD_INSIGHT.html` funciona sin conexión a internet y sin instalación; ábralo en un navegador actual. Los navegadores probados y las lagunas conocidas figuran en las notas de la versión.

Esta guía del usuario está disponible sin conexión en la aplicación. En **Descargas**, en la parte superior de esta página, puede guardarla en PDF en los siete idiomas; la versión alojada ofrece allí también el paquete sin conexión completo con sumas de comprobación SHA-256. En el paquete sin conexión, los PDF están en la carpeta `guide/`. **Imprimir o guardar como PDF** genera un PDF en el idioma actual.

## Problemas frecuentes {#errors}

| Situación | Qué hacer |
|---|---|
| No se muestra ninguna RPBD. | Compruebe que hay al menos dos valores válidos y una mediana positiva; con retribución total, revise los complementos desconocidos. |
| Falta RPBD_Q. | Se necesitan al menos diez observaciones válidas, en la cohorte dinámica y con datos individuales. |
| Falta una variación (Δ). | Compruebe el año inmediatamente anterior y si ambos años pueden calcularse; los años que faltan nunca se sustituyen por 0. |
| Un número no es válido tras cambiar de idioma. | Revise el formato original; corríjalo o acepte el valor reinterpretado que se ofrece. |
| Falla la importación o la apertura de un proyecto. | Lea el código de error; revise el tamaño del archivo, las columnas y los ID; exporte las fórmulas como valores. |
| Un valor aparece como «no publicado». | El filtro de privacidad protege a personas o el valor no está disponible; consulte las notas de la vista de comunicación. |
| Se rechaza una publicación. | Lea el motivo, por ejemplo denominaciones sin confirmar, una base retributiva cambiada o ajustes no válidos. |
