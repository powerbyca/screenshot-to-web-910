/**
 * Catálogos estruturais da UI (nomes, rótulos, rotas de espaço).
 * NÃO contém leituras: nenhum número aqui representa estado real.
 */

export type SpaceKind =
  | "studio-hub"
  | "mesa"
  | "brain"
  | "bible"
  | "studio"
  | "video-flow"
  | "explainer"
  | "colab"
  | "ebooks"
  | "before-after"
  | "ops";

export interface DockSpace {
  id: string;
  label: string;
  kind: SpaceKind;
  icon: string;
  /** painéis específicos para espaços operacionais */
  panels?: { title: string; fields: { key: string; label: string }[] }[];
  actions?: string[];
  links?: { label: string; url: string }[];
}

export interface DockGroup {
  id: string;
  label: string;
  spaces: DockSpace[];
}

export const DOCK_GROUPS: DockGroup[] = [
  {
    id: "g1",
    label: "Visões Estruturais",
    spaces: [
      { id: "studio-hub", label: "Estúdio & Espaços Multi-Cursor", kind: "studio-hub", icon: "MonitorPlay" },
      { id: "mesa", label: "Mesa Diretora & Fluxo Neural", kind: "mesa", icon: "Network" },
      { id: "brain", label: "Segundo Cérebro Autoevolutivo", kind: "brain", icon: "BrainCircuit" },
      { id: "bible", label: "Bíblia Matriz V2.3 + Globo + Financeiro", kind: "bible", icon: "Globe2" },
    ],
  },
  {
    id: "g2",
    label: "Home Office & Engenharia",
    spaces: [
      { id: "github", label: "GitHub / Algora / Polar / IssueHunt", kind: "studio", icon: "Github" },
      { id: "apify", label: "Apify (Ext)", kind: "studio", icon: "Bug" },
      { id: "freela", label: "Upwork / Fiverr / Workana", kind: "studio", icon: "Briefcase" },
      { id: "lovable", label: "Lovable", kind: "studio", icon: "Heart" },
      { id: "opencode", label: "OpenCode V2 / Antigravity", kind: "studio", icon: "Code2" },
    ],
  },
  {
    id: "g3",
    label: "Mídia, Dark & Empresas",
    spaces: [
      { id: "video-flow", label: "Estúdio Vídeo Dark & Google Flow", kind: "video-flow", icon: "Clapperboard" },
      { id: "explainer", label: "Explainer Studio (ManimGL + Tecla M)", kind: "explainer", icon: "Sigma" },
      { id: "colab", label: "Estação Colab PRO", kind: "colab", icon: "Cpu" },
      { id: "ebooks", label: "E-books & Docs", kind: "ebooks", icon: "BookOpen" },
      { id: "before-after", label: "Estúdio Criativo Antes/Depois", kind: "before-after", icon: "SplitSquareHorizontal" },
      {
        id: "kivio-shop",
        label: "Kivio Shop",
        kind: "ops",
        icon: "ShoppingBag",
        panels: [
          { title: "Loja", fields: [{ key: "products", label: "Produtos publicados" }, { key: "orders_today", label: "Pedidos hoje" }, { key: "pending_uploads", label: "Uploads pendentes" }] },
        ],
        actions: ["Publicar lote pendente", "Sincronizar catálogo"],
      },
      {
        id: "kivio-com",
        label: "kivio.com",
        kind: "ops",
        icon: "Globe",
        panels: [
          { title: "Site", fields: [{ key: "uptime", label: "Disponibilidade" }, { key: "last_deploy", label: "Último deploy" }, { key: "visits_today", label: "Visitas hoje" }] },
        ],
        actions: ["Publicar nova versão"],
      },
    ],
  },
  {
    id: "g4",
    label: "Controle Universal & OmniLife",
    spaces: [
      {
        id: "rmm",
        label: "Mini-Jarvis RMM",
        kind: "ops",
        icon: "RadioTower",
        panels: [
          { title: "Breeze RMM", fields: [{ key: "breeze_status", label: "Status" }, { key: "breeze_agents", label: "Agentes" }] },
          { title: "RustDesk", fields: [{ key: "rustdesk_status", label: "Status" }, { key: "rustdesk_sessions", label: "Sessões" }] },
          { title: "Widget", fields: [{ key: "widget_status", label: "Bolinha flutuante" }, { key: "librespeed", label: "LibreSpeed" }] },
        ],
        actions: ["Instalar agente RMM", "Abrir sessão RustDesk"],
      },
      {
        id: "fiscal",
        label: "Fiscal RTC",
        kind: "ops",
        icon: "Landmark",
        panels: [
          { title: "APIs Receita Federal", fields: [{ key: "rf_api_1", label: "API 1 · Consulta CNPJ" }, { key: "rf_api_2", label: "API 2 · Reforma Tributária (RTC)" }, { key: "rf_api_3", label: "API 3 · NF-e / DF-e" }] },
        ],
        actions: ["Emitir apuração RTC"],
      },
      {
        id: "pc-control",
        label: "Controle Total PC (Pastas/Registro/GPU)",
        kind: "ops",
        icon: "HardDrive",
        panels: [
          { title: "Pastas", fields: [{ key: "folders_watched", label: "Pastas monitoradas" }] },
          { title: "Registro", fields: [{ key: "reg_backup", label: "Auto-backup .reg" }, { key: "reg_last_change", label: "Última alteração" }] },
          { title: "GPU · Áudio", fields: [{ key: "gpu_profile", label: "Perfil GPU" }, { key: "audio_device", label: "Dispositivo de áudio" }] },
          { title: "winget", fields: [{ key: "winget_updates", label: "Atualizações disponíveis" }] },
        ],
        actions: ["Aplicar atualizações winget", "Alterar chave de Registro (com backup .reg)"],
      },
      {
        id: "social",
        label: "WhatsApp / Instagram / Telegram",
        kind: "ops",
        icon: "MessagesSquare",
        panels: [
          { title: "WhatsApp", fields: [{ key: "wa_status", label: "Sessão" }, { key: "wa_unread", label: "Não lidas" }] },
          { title: "Instagram", fields: [{ key: "ig_status", label: "Sessão" }, { key: "ig_scheduled", label: "Agendados" }] },
          { title: "Telegram", fields: [{ key: "tg_status", label: "Sessão" }, { key: "tg_unread", label: "Não lidas" }] },
        ],
        actions: ["Enviar resposta pendente"],
      },
      {
        id: "s23-byd",
        label: "S23 Ultra & BYD",
        kind: "ops",
        icon: "Smartphone",
        panels: [
          { title: "S23 Ultra", fields: [{ key: "s23_status", label: "Conexão" }, { key: "s23_battery", label: "Bateria" }] },
          { title: "BYD", fields: [{ key: "byd_status", label: "Conexão" }, { key: "byd_range", label: "Autonomia" }] },
        ],
        actions: ["Espelhar S23 Ultra"],
      },
      {
        id: "omnilife",
        label: "OmniLife Pessoal",
        kind: "ops",
        icon: "Sparkles",
        panels: [
          { title: "Histórico", fields: [{ key: "history_items", label: "Registros" }] },
          { title: "Cópias", fields: [{ key: "copy_L", label: "L:\\" }, { key: "copy_G", label: "G:\\" }, { key: "copy_H", label: "H:\\" }] },
          { title: "Viagens · FIIs", fields: [{ key: "next_trip", label: "Próxima viagem" }, { key: "fii_position", label: "Posição FIIs" }] },
        ],
        actions: ["Copiar para unidades ordenadas"],
      },
    ],
  },
];

export const ALL_SPACES: DockSpace[] = DOCK_GROUPS.flatMap((g) => g.spaces);

export function findSpace(id: string): DockSpace | undefined {
  return ALL_SPACES.find((s) => s.id === id);
}

/** Catálogo de referência exibido como "aguardando gateway" quando offline. */
export const REFERENCE_MODEL_CATALOG = [
  "Nemotron 3 Ultra 550B A55B",
  "Mistral Large 4 1t A52B",
  "Kimi K3.1 Pro",
  "Nemotron 3.5 Super VL 120B A12B",
  "GPT-oss-120b",
  "Nemotron 3 Ultra 550B A55B:Free",
  "Nemotron 3.5 Super VL:Free",
  "Gemma 4 31B IT:Free",
];

export const STUDIO_AUDITORS = [
  "Bot Impeccable UI",
  "Bot Cloudflare Sec Audit",
  "Bot Hallmark Design",
  "Bot Ponytail Code",
  "Bot Mattpocock Eng",
  "Qa Inspetor Entregas Globais",
];

export const PIPELINE_STAGES = ["Entrada", "Cérebro", "Execução", "Auditoria", "Entrega Pronta"];

export const VIDEO_BOTS = [
  "Bot Audio Fishspeech",
  "Bot Audio Voicestudio",
  "Bot Flow Veo",
  "Bot Video Ffmpeg",
  "Bot Moneyprinterturbo",
  "Bot Openmotion",
  "Bot Openshorts Mcp",
];

export const FLOW_MODELS = [
  {
    id: "veo-3.1-lite",
    name: "Veo 3.1 Lite",
    specs: ["720p", "4 / 6 / 8 s", "10 créditos"],
  },
  {
    id: "omni-flash-1.2",
    name: "Omni Flash 1.2",
    specs: ["Áudio nativo + lip-sync", "Omni Extend 3–10 s (até 3 imagens)", "Upscale 360p→1080p grátis (AI Pro)", "Scenebuilder"],
  },
];

export const EXPLAINER_PROFESSORS = ["Theo", "Fabian", "Mason", "Sophie", "Clio"];

export const COLAB_BOTS = [
  "Bot Colab Longcat16",
  "Ltx25",
  "Wan22",
  "Qwen Edit",
  "Qwen Layered",
  "Svi",
  "Ovi",
  "Sam3",
  "Zimage Bf16",
];

export const FINANCE_SHORTCUTS = [
  { label: "Stripe", url: "https://dashboard.stripe.com" },
  { label: "Polar", url: "https://polar.sh/dashboard" },
  { label: "Wise", url: "https://wise.com/home" },
  { label: "Nomad", url: "https://www.nomadglobal.com" },
  { label: "Payoneer", url: "https://myaccount.payoneer.com" },
  { label: "Upwork", url: "https://www.upwork.com/nx/payments/reports/transaction-history" },
  { label: "Fiverr", url: "https://www.fiverr.com/earnings" },
  { label: "Hotmart", url: "https://app.hotmart.com" },
  { label: "Kiwify", url: "https://dashboard.kiwify.com.br" },
  { label: "Amazon KDP", url: "https://kdp.amazon.com/reports" },
];

export const BIBLE_BLOCK_IDS = Array.from({ length: 36 }, (_, i) => String(i).padStart(2, "0"));

/** Nomes oficiais dos 7 Ecossistemas (estrutura; bots e status vêm só da ponte). */
export const ECOSYSTEM_NAMES = [
  "Home Office Global & Bounties",
  "B2B Remoto & SaaS Zero-OpEx",
  "Mini-Jarvis RMM Multi-Plataforma",
  "Mídia, Canais Dark & Explainer Studio",
  "Kivio Shop & Afiliados",
  "Portal kivio.com & Publicidade",
  "OmniLife Pessoal & BYD",
] as const;

/** Títulos estruturais oficiais da Bíblia Matriz V2.3 (status de execução vem só da ponte). */
export const BIBLE_BLOCK_TITLES: Record<string, string> = {
  "00": "Regra Zero & Loop de Veto",
  "01": "Panteão Sênior & Lei Anti-Expurgo",
  "02": "Protocolo Grill V1/V2",
  "03": "Zero Código Manual no Chat",
  "04": "Trava 70% & Checkpoint",
  "05": "Responsabilidade Direta & Loop Síncrono",
  "06": "Identidade Power by CA & Marcas Banidas",
  "07": "Hardware Matriz (Predator RTX 5070)",
  "08": "Governança 3 Camadas (C: / E: / Drive 5 TB)",
  "09": "Antigravity + Hermes + OmniRoute",
  "10": "Docker & WSL2 Zero-OpEx",
  "11": "Dashboard Meta-OS & Zero Mock Data",
  "12": "Túnel Multi-Dispositivo (S23 / TV / BYD)",
  "13": "Arquitetura de Voz 1:1 (4 Portas + CPU)",
  "14": "Varejo & Afiliados (Kivio Shop)",
  "15": "Kivio Shop SaaS",
  "16": "B2B Regional Remoto",
  "17": "Mídia, Canais Dark, Flow & Explainer (Motor E)",
  "18": "Site Power by CA, Micro-SaaS & Catálogo B2B",
  "19": "Painel Financeiro & Protocolo Dona Nauzira",
  "20": "Hard Caps, Memória & Módulo OmniLife",
  "21": "Engenharia Reversa (6 Pilares)",
  "22": "REV-01/02 & SRE por Baseline Dourado",
  "23": "REV-03/04 Determinismo & Mídia (-23 LUFS)",
  "24": "REV-05/10 Prospecção por Intenção",
  "25": "REV-06 Stack SaaS Zero-OpEx",
  "26": "REV-07/08 Qualidade Anti-IA & Tokens",
  "27": "REV-09/11 Blindagem Anti-Injection",
  "28": "Garimpagem, Quarentena & Briefing 07:30",
  "29": "Pivot Estratégico & Motores A–E",
  "30": "Arquitetura Industrial 1:1 & Anti-Banimento",
  "31": "Cadastros Manuais & Cliente Zero",
  "32": "Prioridades P0–P3 & Turno Noturno",
  "33": "Autonomia Total & Semáforo de Exceções",
  "34": "Gestão por Exceção vs. Dossiê",
  "35": "RMM Global Ilimitado & Mini-Jarvis",
};
