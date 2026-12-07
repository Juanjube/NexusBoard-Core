var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_http = __toESM(require("http"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
async function startServer() {
  const app = (0, import_express.default)();
  const httpServer = import_http.default.createServer(app);
  app.use(import_express.default.json());
  const ai = new import_genai.GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
  app.post("/api/mindmap/generate", async (req, res) => {
    try {
      const { prompt: userPrompt, diagramType = "auto", concept, branch } = req.body || {};
      if (!userPrompt && concept) {
        const legacyPrompt = `Based on the concept "${concept}" in the architectural branch "${branch || "AI Core"}", generate 3 structured sub-ideas or child nodes for a technical mind map. Return a JSON array of objects with "label" (string, concise technical title under 6 words) and "details" (string, 1 short sentence description in Spanish).`;
        const response2 = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: legacyPrompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: import_genai.Type.ARRAY,
              items: {
                type: import_genai.Type.OBJECT,
                properties: {
                  label: { type: import_genai.Type.STRING },
                  details: { type: import_genai.Type.STRING }
                },
                required: ["label", "details"]
              }
            }
          }
        });
        let nodes = [];
        try {
          nodes = JSON.parse(response2.text || "[]");
        } catch {
          nodes = [{ label: concept, details: "Sub-idea generada por IA" }];
        }
        return res.json({ nodes });
      }
      if (!userPrompt || typeof userPrompt !== "string" || !userPrompt.trim()) {
        return res.status(400).json({ error: "Se requiere una descripci\xF3n del diagrama a generar." });
      }
      const typeGuidance = {
        auto: "Elige autom\xE1ticamente los tipos de nodos m\xE1s adecuados seg\xFAn la petici\xF3n del usuario (puedes combinar C4, ERD, UML, flujo o mapas mentales).",
        mindmap: "Usa principalmente mindmap_card, radial, sticky y section. Incluye tags, progress (0-100) y descripciones ricas.",
        c4_context: 'Usa arquitectura C4 Nivel 1 (Contexto): c4_person, c4_system (internal y external), c4_boundary opcional. Todo nodo C4 DEBE incluir title, technology (en ingl\xE9s/t\xE9cnico corto sin corchetes, la UI a\xF1ade []) y description. Usa routing="orthogonal" y techLabel en los edges.',
        c4_container: "Usa arquitectura C4 Nivel 2 (Contenedores): c4_person, c4_boundary (como sistema principal contenedor), c4_container (dentro del boundary con parentId apuntando al id del c4_boundary) y c4_system external fuera del boundary. Incluye technology y description en cada nodo y techLabel en cada edge.",
        erd: 'Usa erd_table para entidades con al menos 4-6 fields cada una (name, type como UUID/VARCHAR/INT/TIMESTAMP/DECIMAL, isPrimary, isForeign). Usa edges orthogonal con cardinality ("1", "1..*", "0..*") y verbos de relaci\xF3n.',
        uml: 'Usa uml_class con attributes (con visibilidad +, -, #) y methods (con visibilidad + y tipos de retorno). Usa edges orthogonal con markerEnd="hollow_triangle" para herencia, "diamond" para composici\xF3n o "arrow" para asociaci\xF3n.',
        flowchart: 'Usa flow_start_end, flow_process, flow_decision, flow_document, flow_db y flow_io con edges orthogonal etiquetados (ej. "S\xED", "No").'
      };
      const systemPrompt = `Eres un arquitecto de software senior y especialista en diagramaci\xF3n visual (draw.io, C4 Simon Brown, UML, ERD y mapas mentales).
Genera un diagrama completo, claro y coherente en espa\xF1ol (t\xE9rminos t\xE9cnicos est\xE1ndar permitidos) para:
"${userPrompt.trim()}"

Tipo solicitado: ${diagramType}.
Gu\xEDa de tipo: ${typeGuidance[diagramType] || typeGuidance.auto}

Reglas estrictas:
1. Devuelve entre 5 y 11 nodos bien conectados (si es C4 Contenedores, incluye 1 nodo "c4_boundary" padre y asigna su "id" como "parentId" en 3-5 nodos "c4_container" internos).
2. Usa IDs \xFAnicos y simples como "n1", "n2", "n3"... y "e1", "e2"...
3. En "kind" usa EXACTAMENTE uno de:
   mindmap_card | radial | sticky | section | flow_process | flow_decision | flow_start_end | flow_document | flow_db | flow_io | erd_table | uml_class | c4_person | c4_system | c4_container | c4_component | c4_boundary
4. En colores usa hex legibles en dark mode: "#6366f1", "#38bdf8", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#64748b".
5. En "edges": conecta nodos reales existentes en "nodes" por "source" y "target".
   - routing: "bezier" (mapas mentales) o "orthogonal" (ingenier\xEDa/C4/ERD/UML/flujo) o "straight".
   - lineStyle: "solid" o "dashed".
   - markerEnd: "arrow" | "filled_arrow" | "hollow_triangle" | "diamond" | "none".
   - Para C4/Contenedores incluye siempre "label" (acci\xF3n) y "techLabel" (protocolo ej. "JSON / HTTPS").
   - Para ERD incluye "cardinality" (ej. "1..*").`;
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: systemPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              title: { type: import_genai.Type.STRING, description: "T\xEDtulo corto del diagrama generado" },
              description: { type: import_genai.Type.STRING, description: "Breve descripci\xF3n del sistema o tema" },
              nodes: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    id: { type: import_genai.Type.STRING },
                    kind: { type: import_genai.Type.STRING },
                    title: { type: import_genai.Type.STRING },
                    description: { type: import_genai.Type.STRING },
                    technology: { type: import_genai.Type.STRING },
                    c4Variant: { type: import_genai.Type.STRING },
                    color: { type: import_genai.Type.STRING },
                    icon: { type: import_genai.Type.STRING },
                    parentId: { type: import_genai.Type.STRING },
                    tags: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
                    progress: { type: import_genai.Type.NUMBER },
                    fields: {
                      type: import_genai.Type.ARRAY,
                      items: {
                        type: import_genai.Type.OBJECT,
                        properties: {
                          name: { type: import_genai.Type.STRING },
                          type: { type: import_genai.Type.STRING },
                          isPrimary: { type: import_genai.Type.BOOLEAN },
                          isForeign: { type: import_genai.Type.BOOLEAN }
                        },
                        required: ["name", "type"]
                      }
                    },
                    attributes: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
                    methods: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } }
                  },
                  required: ["id", "kind", "title"]
                }
              },
              edges: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    id: { type: import_genai.Type.STRING },
                    source: { type: import_genai.Type.STRING },
                    target: { type: import_genai.Type.STRING },
                    label: { type: import_genai.Type.STRING },
                    techLabel: { type: import_genai.Type.STRING },
                    cardinality: { type: import_genai.Type.STRING },
                    routing: { type: import_genai.Type.STRING },
                    lineStyle: { type: import_genai.Type.STRING },
                    markerEnd: { type: import_genai.Type.STRING }
                  },
                  required: ["id", "source", "target"]
                }
              }
            },
            required: ["title", "nodes", "edges"]
          }
        }
      });
      const parsed = JSON.parse(response.text || "{}");
      res.json(parsed);
    } catch (error) {
      console.error("Error generating diagram:", error);
      res.status(500).json({ error: error?.message || "Error interno generando el diagrama con IA." });
    }
  });
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const {
        message,
        history = [],
        contextScope = "Central",
        responseMode = "Equilibrado",
        context = {}
      } = req.body || {};
      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Se requiere un mensaje para consultar al asistente." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "No se encontr\xF3 GEMINI_API_KEY configurada en el servidor. Configura la clave para activar las respuestas con IA."
        });
      }
      const todayISO = typeof context.todayISO === "string" ? context.todayISO : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const tasksSummary = Array.isArray(context.tasks) ? context.tasks.slice(0, 25).map((t) => ({
        code: t.code,
        title: t.title,
        column: t.column,
        priority: t.priority,
        dueDate: t.dueDate,
        assignee: t.assignee?.name
      })) : [];
      const eventsSummary = Array.isArray(context.events) ? context.events.slice(0, 20).map((ev) => ({
        title: ev.title,
        time: ev.time,
        day: ev.day,
        source: ev.source || ev.type
      })) : [];
      const recentHistory = Array.isArray(history) ? history.slice(-6).map((m) => `${m.sender === "user" ? "Usuario" : "Asistente"}: ${m.text}`).join("\n") : "";
      const systemInstruction = `Eres Nexus AI, el asistente operativo senior integrado en NexusBoard Core.
Responde siempre en espa\xF1ol claro, \xFAtil y directo, adaptado al \xE1mbito "${contextScope}" y al estilo "${responseMode}".
Fecha actual de referencia: ${todayISO}.

Reglas para acciones estructuradas ("actions"):
- Si el usuario solicita crear una tarea (o usa /tarea), propone una acci\xF3n type="create_task" con title, priority ("Urgente"|"Alta"|"Media"|"Normal"), column ("todo"|"in_progress"|"review"|"done"), dueDate (legible ej. "Hoy", "Ma\xF1ana", o "10 dic"), y tags.
- Si el usuario solicita mover o priorizar/actualizar una tarea existente (ej. /priorizar, mover ticket a Review/Done), propone acciones type="move_task" con taskCode (ej. "NEX-488"), column y/o priority.
- Si el usuario solicita agendar una reuni\xF3n o evento (o usa /evento), propone una acci\xF3n type="create_event" con title, dateISO (formato YYYY-MM-DD relativo a ${todayISO}), startTime ("HH:mm"), endTime ("HH:mm").
- Si la petici\xF3n es consultiva (/resumen, /criticas, preguntas sobre arquitectura o sprint), responde con informaci\xF3n real basada en las tareas y eventos adjuntos y opcionalmente type="summarize" (o actions vac\xEDo []).
- No inventes datos que contradigan el estado actual del tablero.`;
      const promptPayload = `Estado actual del espacio de trabajo:
Tareas Kanban (${tasksSummary.length}): ${JSON.stringify(tasksSummary)}
Eventos de Agenda (${eventsSummary.length}): ${JSON.stringify(eventsSummary)}

Historial reciente:
${recentHistory || "(Inicio de conversaci\xF3n)"}

Mensaje del usuario:
"${message.trim()}"`;
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: promptPayload,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              reply: {
                type: import_genai.Type.STRING,
                description: "Respuesta principal clara en espa\xF1ol para mostrar al usuario."
              },
              bullets: {
                type: import_genai.Type.ARRAY,
                items: { type: import_genai.Type.STRING },
                description: "Lista opcional de puntos clave o m\xE9tricas concretas."
              },
              actions: {
                type: import_genai.Type.ARRAY,
                description: "Acciones propuestas que el usuario confirmar\xE1 antes de aplicar.",
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    type: {
                      type: import_genai.Type.STRING,
                      description: "Uno de: create_task | move_task | create_event | summarize"
                    },
                    label: {
                      type: import_genai.Type.STRING,
                      description: "Etiqueta breve de la acci\xF3n propuesta para el bot\xF3n de confirmaci\xF3n."
                    },
                    title: { type: import_genai.Type.STRING },
                    taskCode: { type: import_genai.Type.STRING },
                    column: { type: import_genai.Type.STRING },
                    priority: { type: import_genai.Type.STRING },
                    dueDate: { type: import_genai.Type.STRING },
                    tags: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
                    dateISO: { type: import_genai.Type.STRING },
                    startTime: { type: import_genai.Type.STRING },
                    endTime: { type: import_genai.Type.STRING }
                  },
                  required: ["type", "label"]
                }
              }
            },
            required: ["reply"]
          }
        }
      });
      const parsed = JSON.parse(response.text || "{}");
      if (!parsed || typeof parsed.reply !== "string") {
        return res.status(502).json({ error: "La respuesta del modelo de IA no tuvo el formato esperado." });
      }
      res.json({
        reply: parsed.reply,
        bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
        actions: Array.isArray(parsed.actions) ? parsed.actions : []
      });
    } catch (error) {
      console.error("Error in /api/ai/chat:", error);
      res.status(500).json({
        error: error?.message || "No se pudo conectar con Nexus AI. Verifica tu conexi\xF3n e int\xE9ntalo de nuevo."
      });
    }
  });
  const isHmrDisabled = process.env.DISABLE_HMR === "true";
  const vite = await (0, import_vite.createServer)({
    server: {
      middlewareMode: true,
      allowedHosts: true,
      hmr: isHmrDisabled ? false : { server: httpServer },
      ws: isHmrDisabled ? false : { server: httpServer }
    },
    plugins: isHmrDisabled ? [
      {
        name: "disable-hmr-ws-client",
        enforce: "post",
        transform(code, id) {
          if (id.includes("vite/dist/client/client.mjs")) {
            return {
              code: code.replace(
                "transport.connect(createHMRHandler(handleMessage));",
                "/* WebSocket HMR disabled when DISABLE_HMR=true */"
              ),
              map: null
            };
          }
        }
      }
    ] : [],
    appType: "spa"
  });
  app.use(vite.middlewares);
  const PORT = 3e3;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer();
