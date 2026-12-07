import express from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // API endpoint for generating polymorphic diagrams & mind maps with Gemini
  app.post('/api/mindmap/generate', async (req, res) => {
    try {
      const { prompt: userPrompt, diagramType = 'auto', concept, branch } = req.body || {};

      // Legacy single-branch expansion compatibility
      if (!userPrompt && concept) {
        const legacyPrompt = `Based on the concept "${concept}" in the architectural branch "${branch || 'AI Core'}", generate 3 structured sub-ideas or child nodes for a technical mind map. Return a JSON array of objects with "label" (string, concise technical title under 6 words) and "details" (string, 1 short sentence description in Spanish).`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: legacyPrompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  details: { type: Type.STRING },
                },
                required: ['label', 'details'],
              },
            },
          },
        });

        let nodes = [];
        try {
          nodes = JSON.parse(response.text || '[]');
        } catch {
          nodes = [{ label: concept, details: 'Sub-idea generada por IA' }];
        }
        return res.json({ nodes });
      }

      if (!userPrompt || typeof userPrompt !== 'string' || !userPrompt.trim()) {
        return res.status(400).json({ error: 'Se requiere una descripción del diagrama a generar.' });
      }

      const typeGuidance: Record<string, string> = {
        auto: 'Elige automáticamente los tipos de nodos más adecuados según la petición del usuario (puedes combinar C4, ERD, UML, flujo o mapas mentales).',
        mindmap: 'Usa principalmente mindmap_card, radial, sticky y section. Incluye tags, progress (0-100) y descripciones ricas.',
        c4_context: 'Usa arquitectura C4 Nivel 1 (Contexto): c4_person, c4_system (internal y external), c4_boundary opcional. Todo nodo C4 DEBE incluir title, technology (en inglés/técnico corto sin corchetes, la UI añade []) y description. Usa routing="orthogonal" y techLabel en los edges.',
        c4_container: 'Usa arquitectura C4 Nivel 2 (Contenedores): c4_person, c4_boundary (como sistema principal contenedor), c4_container (dentro del boundary con parentId apuntando al id del c4_boundary) y c4_system external fuera del boundary. Incluye technology y description en cada nodo y techLabel en cada edge.',
        erd: 'Usa erd_table para entidades con al menos 4-6 fields cada una (name, type como UUID/VARCHAR/INT/TIMESTAMP/DECIMAL, isPrimary, isForeign). Usa edges orthogonal con cardinality ("1", "1..*", "0..*") y verbos de relación.',
        uml: 'Usa uml_class con attributes (con visibilidad +, -, #) y methods (con visibilidad + y tipos de retorno). Usa edges orthogonal con markerEnd="hollow_triangle" para herencia, "diamond" para composición o "arrow" para asociación.',
        flowchart: 'Usa flow_start_end, flow_process, flow_decision, flow_document, flow_db y flow_io con edges orthogonal etiquetados (ej. "Sí", "No").',
      };

      const systemPrompt = `Eres un arquitecto de software senior y especialista en diagramación visual (draw.io, C4 Simon Brown, UML, ERD y mapas mentales).
Genera un diagrama completo, claro y coherente en español (términos técnicos estándar permitidos) para:
"${userPrompt.trim()}"

Tipo solicitado: ${diagramType}.
Guía de tipo: ${typeGuidance[diagramType] || typeGuidance.auto}

Reglas estrictas:
1. Devuelve entre 5 y 11 nodos bien conectados (si es C4 Contenedores, incluye 1 nodo "c4_boundary" padre y asigna su "id" como "parentId" en 3-5 nodos "c4_container" internos).
2. Usa IDs únicos y simples como "n1", "n2", "n3"... y "e1", "e2"...
3. En "kind" usa EXACTAMENTE uno de:
   mindmap_card | radial | sticky | section | flow_process | flow_decision | flow_start_end | flow_document | flow_db | flow_io | erd_table | uml_class | c4_person | c4_system | c4_container | c4_component | c4_boundary
4. En colores usa hex legibles en dark mode: "#6366f1", "#38bdf8", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#64748b".
5. En "edges": conecta nodos reales existentes en "nodes" por "source" y "target".
   - routing: "bezier" (mapas mentales) o "orthogonal" (ingeniería/C4/ERD/UML/flujo) o "straight".
   - lineStyle: "solid" o "dashed".
   - markerEnd: "arrow" | "filled_arrow" | "hollow_triangle" | "diamond" | "none".
   - Para C4/Contenedores incluye siempre "label" (acción) y "techLabel" (protocolo ej. "JSON / HTTPS").
   - Para ERD incluye "cardinality" (ej. "1..*").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: systemPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Título corto del diagrama generado' },
              description: { type: Type.STRING, description: 'Breve descripción del sistema o tema' },
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    kind: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    technology: { type: Type.STRING },
                    c4Variant: { type: Type.STRING },
                    color: { type: Type.STRING },
                    icon: { type: Type.STRING },
                    parentId: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    progress: { type: Type.NUMBER },
                    fields: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          type: { type: Type.STRING },
                          isPrimary: { type: Type.BOOLEAN },
                          isForeign: { type: Type.BOOLEAN },
                        },
                        required: ['name', 'type'],
                      },
                    },
                    attributes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    methods: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'kind', 'title'],
                },
              },
              edges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    source: { type: Type.STRING },
                    target: { type: Type.STRING },
                    label: { type: Type.STRING },
                    techLabel: { type: Type.STRING },
                    cardinality: { type: Type.STRING },
                    routing: { type: Type.STRING },
                    lineStyle: { type: Type.STRING },
                    markerEnd: { type: Type.STRING },
                  },
                  required: ['id', 'source', 'target'],
                },
              },
            },
            required: ['title', 'nodes', 'edges'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json(parsed);
    } catch (error: any) {
      console.error('Error generating diagram:', error);
      res.status(500).json({ error: error?.message || 'Error interno generando el diagrama con IA.' });
    }
  });

  // Real conversational AI & workspace action proposals endpoint
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const {
        message,
        history = [],
        contextScope = 'Central',
        responseMode = 'Equilibrado',
        context = {},
      } = req.body || {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Se requiere un mensaje para consultar al asistente.' });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'No se encontró GEMINI_API_KEY configurada en el servidor. Configura la clave para activar las respuestas con IA.',
        });
      }

      const todayISO = typeof context.todayISO === 'string'
        ? context.todayISO
        : new Date().toISOString().slice(0, 10);

      const tasksSummary = Array.isArray(context.tasks)
        ? context.tasks.slice(0, 25).map((t: any) => ({
            code: t.code,
            title: t.title,
            column: t.column,
            priority: t.priority,
            dueDate: t.dueDate,
            assignee: t.assignee?.name,
          }))
        : [];

      const eventsSummary = Array.isArray(context.events)
        ? context.events.slice(0, 20).map((ev: any) => ({
            title: ev.title,
            time: ev.time,
            day: ev.day,
            source: ev.source || ev.type,
          }))
        : [];

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: any) => `${m.sender === 'user' ? 'Usuario' : 'Asistente'}: ${m.text}`)
            .join('\n')
        : '';

      const systemInstruction = `Eres Nexus AI, el asistente operativo senior integrado en NexusBoard Core.
Responde siempre en español claro, útil y directo, adaptado al ámbito "${contextScope}" y al estilo "${responseMode}".
Fecha actual de referencia: ${todayISO}.

Reglas para acciones estructuradas ("actions"):
- Si el usuario solicita crear una tarea (o usa /tarea), propone una acción type="create_task" con title, priority ("Urgente"|"Alta"|"Media"|"Normal"), column ("todo"|"in_progress"|"review"|"done"), dueDate (legible ej. "Hoy", "Mañana", o "10 dic"), y tags.
- Si el usuario solicita mover o priorizar/actualizar una tarea existente (ej. /priorizar, mover ticket a Review/Done), propone acciones type="move_task" con taskCode (ej. "NEX-488"), column y/o priority.
- Si el usuario solicita agendar una reunión o evento (o usa /evento), propone una acción type="create_event" con title, dateISO (formato YYYY-MM-DD relativo a ${todayISO}), startTime ("HH:mm"), endTime ("HH:mm").
- Si la petición es consultiva (/resumen, /criticas, preguntas sobre arquitectura o sprint), responde con información real basada en las tareas y eventos adjuntos y opcionalmente type="summarize" (o actions vacío []).
- No inventes datos que contradigan el estado actual del tablero.`;

      const promptPayload = `Estado actual del espacio de trabajo:
Tareas Kanban (${tasksSummary.length}): ${JSON.stringify(tasksSummary)}
Eventos de Agenda (${eventsSummary.length}): ${JSON.stringify(eventsSummary)}

Historial reciente:
${recentHistory || '(Inicio de conversación)'}

Mensaje del usuario:
"${message.trim()}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptPayload,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Respuesta principal clara en español para mostrar al usuario.',
              },
              bullets: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Lista opcional de puntos clave o métricas concretas.',
              },
              actions: {
                type: Type.ARRAY,
                description: 'Acciones propuestas que el usuario confirmará antes de aplicar.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: 'Uno de: create_task | move_task | create_event | summarize',
                    },
                    label: {
                      type: Type.STRING,
                      description: 'Etiqueta breve de la acción propuesta para el botón de confirmación.',
                    },
                    title: { type: Type.STRING },
                    taskCode: { type: Type.STRING },
                    column: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    dueDate: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    dateISO: { type: Type.STRING },
                    startTime: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                  },
                  required: ['type', 'label'],
                },
              },
            },
            required: ['reply'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (!parsed || typeof parsed.reply !== 'string') {
        return res.status(502).json({ error: 'La respuesta del modelo de IA no tuvo el formato esperado.' });
      }
      res.json({
        reply: parsed.reply,
        bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      });
    } catch (error: any) {
      console.error('Error in /api/ai/chat:', error);
      res.status(500).json({
        error: error?.message || 'No se pudo conectar con Nexus AI. Verifica tu conexión e inténtalo de nuevo.',
      });
    }
  });

  const isHmrDisabled = process.env.DISABLE_HMR === 'true';

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      allowedHosts: true,
      hmr: isHmrDisabled ? false : { server: httpServer },
      ws: isHmrDisabled ? false : { server: httpServer },
    },
    plugins: isHmrDisabled
      ? [
          {
            name: 'disable-hmr-ws-client',
            enforce: 'post',
            transform(code, id) {
              if (id.includes('vite/dist/client/client.mjs')) {
                return {
                  code: code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* WebSocket HMR disabled when DISABLE_HMR=true */'
                  ),
                  map: null,
                };
              }
            },
          },
        ]
      : [],
    appType: 'spa',
  });

  app.use(vite.middlewares);

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
