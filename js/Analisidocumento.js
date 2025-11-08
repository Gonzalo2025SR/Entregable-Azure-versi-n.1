// Archivo: analyzeDocument.js

// Configuración de Azure


/**
 * Formatea el valor de confianza a un porcentaje legible
 * @param {number} confidence - Valor de confianza entre 0 y 1
 * @returns {object} Objeto con el valor formateado y detalles
 */
function formatConfidence(confidence) {
    if (typeof confidence !== 'number' || isNaN(confidence)) {
        return {
            valor: 'No disponible',
            clase: 'confianza-na',
            detalle: 'El servicio no proporcionó un valor de confianza para este elemento'
        };
    }
    const percentage = Math.round(confidence * 100);
    let clase = 'confianza-baja';
    let detalle = 'Baja confianza en la extracción';
    
    if (percentage >= 90) {
        clase = 'confianza-alta';
        detalle = 'Alta confianza en la extracción';
    } else if (percentage >= 70) {
        clase = 'confianza-media';
        detalle = 'Confianza media en la extracción';
    }
    
    return {
        valor: percentage + '%',
        clase,
        detalle
    };
}

// Estado del análisis
let currentAnalysis = {
    isProcessing: false,
    documentUrl: "",
    startTime: null,
    progress: 0
};

/**
 * Prepara y valida una URL para su análisis
 * @param {string} url - URL del documento a analizar
 * @returns {string} URL preparada y codificada
 */
function prepareDocumentUrl(url) {
    try {
        const urlObj = new URL(url);
        // Decodificar primero por si ya está codificada
        const decodedUrl = decodeURIComponent(url);
        // Volver a codificar correctamente
        return encodeURI(decodedUrl);
    } catch (e) {
        throw new Error("La URL proporcionada no es válida. Por favor, ingrese una URL completa (incluyendo http:// o https://)");
    }
}

/**
 * Actualiza el progreso del análisis en la interfaz
 * @param {number} progress - Porcentaje de progreso (0-100)
 * @param {string} message - Mensaje a mostrar
 */
function updateProgress(progress, message) {
    const progressElement = document.getElementById('analysisProgress');
    const statusElement = document.getElementById('loadingStatus');
    
    if (progressElement) {
        progressElement.value = progress;
        currentAnalysis.progress = progress;
    }
    
    if (statusElement) {
        const elapsedTime = currentAnalysis.startTime ? 
            Math.round((Date.now() - currentAnalysis.startTime) / 1000) : 0;
        statusElement.textContent = `${message} (${elapsedTime}s transcurridos)`;
    }
}

/**
 * Procesa y formatea los resultados del análisis
 * @param {Object} analyzeResult - Resultado del análisis
 * @returns {Object} Resultados formateados
 */
function processResults(analyzeResult) {
    const results = {
        texto: [],
        tablas: [],
        formularios: []
    };

    // Procesar texto
    if (analyzeResult.paragraphs) {
        // Helper: intentar extraer/average de confianza desde palabras/lines si el párrafo no trae 'confidence'
        const getConfidenceForParagraph = (p) => {
            if (p == null) return null;
            if (p.confidence !== undefined && p.confidence !== null) return p.confidence;

            // Si contiene palabras con confianza, promediar
            if (Array.isArray(p.words) && p.words.length) {
                const vals = p.words.map(w => {
                    if (w == null) return null;
                    if (typeof w.confidence === 'number') return w.confidence;
                    if (w.confidence && typeof w.confidence.value === 'number') return w.confidence.value;
                    return null;
                }).filter(v => v !== null && !isNaN(v));
                if (vals.length) return vals.reduce((a,b) => a + b, 0) / vals.length;
            }

            // Si contiene líneas, intentar sacar confidencias desde words en cada línea
            if (Array.isArray(p.lines) && p.lines.length) {
                const vals = [];
                p.lines.forEach(line => {
                    if (Array.isArray(line.words) && line.words.length) {
                        line.words.forEach(w => {
                            if (w == null) return;
                            if (typeof w.confidence === 'number') vals.push(w.confidence);
                            else if (w.confidence && typeof w.confidence.value === 'number') vals.push(w.confidence.value);
                        });
                    }
                });
                if (vals.length) return vals.reduce((a,b) => a + b, 0) / vals.length;
            }

            // Fallback: intentar buscar en readResults (palabras por página) si está disponible
            if (Array.isArray(analyzeResult.readResults)) {
                const vals = [];
                analyzeResult.readResults.forEach(page => {
                    (page.lines || []).forEach(line => {
                        if (!line || !line.content) return;
                        // si el texto de la línea aparece en el párrafo, tomar sus palabras
                        if (p.content && p.content.includes(line.content)) {
                            (line.words || []).forEach(w => {
                                if (typeof w.confidence === 'number') vals.push(w.confidence);
                                else if (w.confidence && typeof w.confidence.value === 'number') vals.push(w.confidence.value);
                            });
                        }
                    });
                });
                if (vals.length) return vals.reduce((a,b) => a + b, 0) / vals.length;
            }

            return null;
        };

        results.texto = analyzeResult.paragraphs.map(p => {
            const confCandidate = getConfidenceForParagraph(p);
            // Store raw numeric confidence (0..1) or null; formatting is handled by the UI
            return {
                texto: p.content || '',
                confianza: (typeof confCandidate === 'number' && !isNaN(confCandidate)) ? confCandidate : null,
                ubicacion: p.boundingRegions?.[0]
            };
        });
    } else if (analyzeResult.readResults) {
        // Fallback: algunos modelos devuelven texto en readResults (líneas/palabras)
        const textos = [];
        analyzeResult.readResults.forEach(page => {
            (page.lines || []).forEach(line => {
                // intentar promediar la confianza a nivel de palabra si está disponible
                let avgConf = null;
                if (Array.isArray(line.words) && line.words.length) {
                    const confidences = line.words.map(w => (typeof w.confidence === 'number' ? w.confidence : (w.confidence?.value ?? null))).filter(v => v !== null && !isNaN(v));
                    if (confidences.length) {
                        avgConf = confidences.reduce((a,b) => a + b, 0) / confidences.length;
                    }
                }
                textos.push({ texto: line.content || '', confianza: (typeof avgConf === 'number' && !isNaN(avgConf)) ? avgConf : null });
            });
        });
        results.texto = textos;
    }

    // Procesar tablas
    if (analyzeResult.tables) {
        results.tablas = analyzeResult.tables.map(table => ({
            filas: table.rowCount,
            columnas: table.columnCount,
            celdas: table.cells.map(cell => ({
                texto: cell.content,
                fila: cell.rowIndex,
                columna: cell.columnIndex
            }))
        }));
    }

    // Procesar campos de formulario si existen
    if (analyzeResult.fields) {
        results.formularios = Object.entries(analyzeResult.fields).map(([key, value]) => ({
            nombre: key,
            valor: value.content || 'Sin contenido',
            // store raw confidence number (if any); UI will format
            confianza: (typeof value.confidence === 'number' && !isNaN(value.confidence)) ? value.confidence : null
        }));
    }

    return results;
}

/**
 * Función principal para analizar un documento
 * @param {string} inputUrl - URL del documento a analizar
 * @returns {Promise<Object>} Resultados del análisis
 */
async function analyzeDocument(inputUrl) {
    if (currentAnalysis.isProcessing) {
        throw new Error("Ya hay un análisis en proceso. Por favor, espere a que termine.");
    }

    try {
        // Inicializar el estado del análisis
        currentAnalysis = {
            isProcessing: true,
            documentUrl: inputUrl,
            startTime: Date.now(),
            progress: 0
        };

        if (!inputUrl) {
            throw new Error("Por favor, ingrese una URL de documento");
        }

        // Preparar la URL del documento
        const preparedUrl = prepareDocumentUrl(inputUrl);
        updateProgress(10, "Preparando documento para análisis...");

        // 1️⃣ Enviar el documento para análisis
        const analyzeUrl = `${config.endpoint}/formrecognizer/documentModels/${config.modelId}:analyze?api-version=${config.apiVersion}`;
        
        const analyzeResponse = await fetch(analyzeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Ocp-Apim-Subscription-Key": config.key,
            },
            body: JSON.stringify({
                urlSource: preparedUrl,
            }),
        });

        if (!analyzeResponse.ok) {
            const error = await analyzeResponse.text();
            throw new Error(`Error al iniciar análisis: ${error}`);
        }

        updateProgress(30, "Documento enviado, iniciando análisis...");

        // 2️⃣ Monitorear el progreso del análisis
        const operationLocation = analyzeResponse.headers.get("operation-location");
        let result;
        let retryCount = 0;
        const maxRetries = 60; // 3 minutos máximo

        while (retryCount < maxRetries) {
            const pollResponse = await fetch(operationLocation, {
                headers: { "Ocp-Apim-Subscription-Key": config.key },
            });

            result = await pollResponse.json();
            
            if (result.status === "succeeded") {
                    updateProgress(100, "¡Análisis completado!");
                    // Loguear analyzeResult para debugging (útil para ver la estructura y campos de confianza)
                    try {
                        console.debug('ANALYZE_RESULT:', JSON.stringify(result.analyzeResult, null, 2));
                    } catch (e) {
                        console.debug('ANALYZE_RESULT (raw):', result.analyzeResult);
                    }
                    return processResults(result.analyzeResult);
            } else if (result.status === "failed") {
                throw new Error("El análisis falló: " + result.error.message);
            }

            // Actualizar progreso
            retryCount++;
            const progress = Math.min(30 + (retryCount * 1.1), 95);
            updateProgress(progress, "Analizando documento...");

            await new Promise(resolve => setTimeout(resolve, 3000));
        }

        throw new Error("El análisis excedió el tiempo máximo permitido");

    } catch (err) {
        let errorMessage = "Error desconocido durante el análisis";
        
        if (err.message.includes("InvalidContent")) {
            errorMessage = "El documento no es accesible o no es un formato válido";
        } else if (err.message.includes("404")) {
            errorMessage = "No se pudo encontrar el documento. Verifique la URL";
        } else if (err.message.includes("CORS")) {
            errorMessage = "El documento no es accesible debido a restricciones de seguridad. Intente con un documento público";
        }

        throw new Error(errorMessage);

    } finally {
        currentAnalysis.isProcessing = false;
    }
}

// Exportar funciones para uso en la interfaz
window.documentAnalyzer = {
    analyze: analyzeDocument,
    isProcessing: () => currentAnalysis.isProcessing,
    getCurrentProgress: () => currentAnalysis.progress
};
