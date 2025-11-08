# Analizador de Documentos con Azure Document Intelligence

Este proyecto es una aplicación web que permite analizar documentos utilizando Azure Document Intelligence. La aplicación proporciona una interfaz intuitiva para cargar documentos y visualizar los resultados del análisis.

## Características

- 📄 Análisis de texto: Extrae texto de documentos con niveles de confianza
- 📊 Detección de tablas: Identifica y formatea tablas encontradas en el documento
- 📝 Extracción de formularios: Reconoce y extrae campos de formularios
- 🎯 Indicadores de confianza: Muestra el nivel de confianza para cada extracción
- 💫 Interfaz amigable: Diseño responsive y fácil de usar

## Estructura del Proyecto

```
EntregableBot/
├── bot.html              # Página principal del bot
├── Document.html         # Interfaz del analizador de documentos
├── css/
│   └── estilo.css       # Estilos globales
└── js/
    └── Analisidocumento.js  # Lógica de análisis de documentos
```

## Cómo Usar

1. Abra `Document.html` en su navegador
2. Ingrese la URL del documento que desea analizar
   - Puede usar el botón "Cargar documento de ejemplo" para probar la funcionalidad
3. Haga clic en "Analizar Documento"
4. Los resultados se mostrarán en la pantalla, incluyendo:
   - Texto extraído con niveles de confianza
   - Tablas detectadas
   - Campos de formulario identificados

## Características Técnicas

- Integración con Azure Document Intelligence API
- Interfaz responsive con diseño moderno
- Soporte para modo claro/oscuro
- Manejo de errores y estados de carga
- Formateo automático de resultados

## Requisitos

- Navegador web moderno con soporte para JavaScript
- Conexión a Internet
- URL válida del documento a analizar (formatos soportados por Azure Document Intelligence)

## Tecnologías Utilizadas

- HTML5
- CSS3 (Variables CSS para temas)
- JavaScript (ES6+)
- Azure Document Intelligence API

## Notas de Desarrollo

- La aplicación utiliza variables CSS para mantener consistencia en el diseño
- Incluye manejo de errores y estados de carga para mejor experiencia de usuario
- Los resultados se muestran en un formato fácil de leer con emojis para mejor visualización