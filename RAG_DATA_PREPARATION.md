# Recuperación documental pública

La compilación produce `open-data/documents.json` con documentos y un índice invertido de términos. Cada documento tiene un identificador persistente, una huella de edición, clasificación temática y distrital, fuente, fechas de revisión y vigencia cuando constan, y fragmentos numerados. Los fragmentos contienen resúmenes del catálogo editorial y de las lecciones. Las entradas de archivo conservan su carácter histórico.

`retrievePublic(bundle, query, options)` permite limitar por distrito, fecha y cantidad. Las referencias de alcance general permanecen disponibles en búsquedas distritales. Al no haber vigencia explícita se conserva nula. La recuperación distingue coincidencias indexadas y aproximadas y deja los documentos vencidos fuera salvo solicitud expresa. Transparencia usa la misma función y enlaza cada resultado a su fuente. Los datos privados quedan fuera del artefacto y de los parámetros de recuperación. No se contrató un proveedor de embeddings. Una evaluación futura de búsqueda semántica requerirá un conjunto de consultas con relevancia revisada.

La versión 4.32.0 añade referencias verificadas para Chira AI y un segundo ordenamiento sobre el mismo catálogo. El origen, el periodo y las fechas se conservan junto a cada extracto. [Ranking y límites de recuperación](AI_RAG.md).
