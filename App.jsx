import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, configurado } from "./supabase";
import logoEscuro from "./logo-escuro.svg";
import logoClaro from "./logo.svg";
import {
  ResponsiveContainer, ComposedChart, LineChart, Area, Line, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, ReferenceLine, ReferenceDot, Treemap, RadialBarChart, RadialBar, PolarAngleAxis,
} from "recharts";

/* =========================================================
   Idioma (PT / EN) e formatação
   ========================================================= */
let LANG = "pt";
const T = (pt, en) => (LANG === "en" ? en : pt);
const LOC = () => (LANG === "en" ? "en-US" : "pt-BR");
const TR = {
  "Recebido": "Received", "Recebido com atraso": "Received late", "A vencer": "Not yet due", "Vencido": "Overdue",
  "Em cobrança": "In collection", "Recuperado": "Recovered", "Perda": "Written off", "Pago": "Paid", "Pago com atraso": "Paid late",
  "Em negociação": "Negotiating", "Acordo em andamento": "Agreement in progress", "Em cobrança judicial": "In litigation",
  "Cobrança amigável": "Friendly reminder", "Acordo firmado": "Agreement signed", "Protesto": "Formal protest", "Jurídico": "Legal action", "Baixa como perda": "Written off",
  "Cloud e licenças": "Cloud & licenses", "Terceirizados": "Contractors", "Hardware": "Hardware", "Aluguel e condomínio": "Rent & building",
  "Telecom": "Telecom", "Marketing": "Marketing", "Serviços profissionais": "Professional services", "Utilidades": "Utilities", "Benefícios": "Benefits",
  "Viagens": "Travel", "Facilities": "Facilities", "Treinamento": "Training", "Seguros": "Insurance",
  "Operações": "Operations", "Administrativo": "Administration", "Comercial": "Sales", "TI Interna": "Internal IT",
  "Suporte gerenciado": "Managed support", "Cloud e infraestrutura": "Cloud & infrastructure", "Consultoria em dados": "Data consulting",
  "Licenciamento de software": "Software licensing", "Projeto de implantação": "Implementation project",
  "Varejo": "Retail", "Saúde": "Healthcare", "Indústria": "Manufacturing", "Logística": "Logistics", "Educação": "Education",
  "Financeiro": "Financial services", "Agronegócio": "Agribusiness", "Construção": "Construction",
  "Otimista": "Optimistic", "Base": "Base", "Pessimista": "Pessimistic", "Realizado": "Actual",
  "Folha e encargos": "Payroll and charges", "Impostos sobre faturamento": "Sales taxes", "IRPJ e CSLL": "Income taxes", "Empréstimos": "Loans",
  "Investimentos (hardware)": "Capex (hardware)", "Despesas financeiras": "Financial expenses", "Financeiro": "Finance", "Tributos": "Taxes",
  "Fixa": "Fixed", "Variável": "Variable", "Ativo": "Active", "Encerrado": "Ended", "Cancelado": "Cancelled", "Projetos de implantação": "Implementation projects",
  "Não renovou por preço": "Didn't renew over price", "Trocou de fornecedor": "Switched provider", "Encerrou a operação no Brasil": "Closed Brazil operations",
  "Internalizou o serviço": "Brought the service in-house", "Corte de orçamento": "Budget cut", "Inadimplência": "Non-payment",
  "Diretoria": "Board", "Gestor": "Manager", "Analista": "Analyst", "Auditoria": "Audit", "Aguardando aprovação": "Awaiting approval", "Aprovado": "Approved",
  "Reprovado": "Rejected", "Automática": "Automatic", "Sem perfil": "No role", "Conciliado": "Reconciled", "Pendente": "Pending",
};
const tr = (s) => (LANG === "en" ? TR[s] || s : s);
const C = {
  ouro: "#B08A4A", ouroClaro: "#D9BC86", escuro: "#1C1B19", cinza: "#8A8378", linha: "#ECE7DE",
  despesa: "#D6CFC3", verde: "#4E8F64", coral: "#D0603F", azul: "#5D7FA8",
};
const brl = (v) => (v ?? 0).toLocaleString(LOC(), { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const curto = (v) => {
  const a = Math.abs(v ?? 0), s = v < 0 ? "−" : "";
  const n = (x, d) => x.toLocaleString(LOC(), { maximumFractionDigits: d });
  if (a >= 1e6) return `${s}R$ ${n(a / 1e6, 1)} ${T("mi", "M")}`;
  if (a >= 1e3) return `${s}R$ ${n(a / 1e3, 0)} ${T("mil", "K")}`;
  return `${s}R$ ${n(a, 0)}`;
};
const pct = (v, d = 1) => `${(v * 100).toLocaleString(LOC(), { maximumFractionDigits: d })}%`;
const num = (v, d = 0) => (v ?? 0).toLocaleString(LOC(), { maximumFractionDigits: d });
const data = (d) => { if (!d) return "—"; const [a, m, dd] = d.split("-"); return LANG === "en" ? `${m}/${dd}/${a}` : `${dd}/${m}/${a}`; };
const MESES_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MESES = () => (LANG === "en" ? MESES_EN : MESES_PT);
const mesNome = (m) => { const [a, mm] = m.split("-"); return `${MESES()[+mm - 1]}/${a.slice(2)}`; };
const soma = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const media = (arr) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0);
const aberto = (r) => Number(r.valor) - Number(r.valor_recebido || 0);
const dias = (a, b) => (new Date(b) - new Date(a)) / 864e5;
const agrupar = (arr, chave, valor) => {
  const m = {};
  arr.forEach((x) => { const k = typeof chave === "function" ? chave(x) : x[chave]; m[k] = (m[k] || 0) + Number(valor(x)); });
  return Object.entries(m).map(([nome, v]) => ({ nome, valor: v })).sort((a, b) => b.valor - a.valor);
};
const opc = (arr, f) => [...new Set(arr.map(f))].filter(Boolean).sort();

/* número que sobe na primeira exibição */
function Contador({ valor, formato = curto }) {
  const [v, setV] = useState(0);
  const feito = useRef(false);
  useEffect(() => {
    if (feito.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(valor); return; }
    feito.current = true;
    const ini = performance.now(), dur = 900;
    let id;
    const passo = (t) => { const p = Math.min(1, (t - ini) / dur); setV(valor * (1 - Math.pow(1 - p, 3))); if (p < 1) id = requestAnimationFrame(passo); };
    id = requestAnimationFrame(passo);
    const garantia = setTimeout(() => setV(valor), dur + 200);
    return () => { cancelAnimationFrame(id); clearTimeout(garantia); };
  }, [valor]);
  return <>{formato(v)}</>;
}

/* =========================================================
   Cálculos de gestão (usados em várias telas)
   ========================================================= */
const HORIZONTE = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"];
const REC_PADRAO = { Otimista: 50, Base: 30, Pessimista: 10 };
const LICENCA = 640000;

function runwayDe(serie) {
  const i = serie.findIndex((x) => x.saldo < 0);
  return i === -1 ? { meses: null, mes: null } : { meses: i, mes: serie[i].mes };
}

function calcular(d) {
  const real = d.fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes));
  const caixa = real.at(-1)?.saldo_final ?? 0;
  const cen = (c) => d.fluxo.filter((f) => f.cenario === c).sort((a, b) => a.mes.localeCompare(b.mes)).map((f) => ({ ...f, saldo: Number(f.saldo_final) }));
  const runway = Object.fromEntries(["Otimista", "Base", "Pessimista"].map((c) => [c, runwayDe(cen(c))]));
  const saidaMedia = media(real.slice(-6).map((f) => Number(f.saidas)));
  const cobertura = caixa / saidaMedia;

  const janela = (m, de, ate) => m >= de && m <= ate;
  const recebidas = d.cr.filter((r) => r.data_recebimento && ["Recebido", "Recebido com atraso"].includes(r.status));
  const pmr = (de, ate) => media(recebidas.filter((r) => janela(r.data_recebimento.slice(0, 7), de, ate)).map((r) => dias(r.data_emissao, r.data_recebimento)));
  const pagas = d.cp.filter((r) => r.data_pagamento);
  const pmp = (de, ate) => media(pagas.filter((r) => janela(r.data_pagamento.slice(0, 7), de, ate)).map((r) => dias(r.data_emissao, r.data_pagamento)));
  const margem = (de, ate) => { const t = dreCalc(d, MESES_2026.filter((x) => janela(x, de, ate))).tot; return t.rl ? t.ebitda / t.rl : 0; };
  const A = ["2026-09", "2026-11"], B = ["2026-06", "2026-08"];
  const ind = {
    pmr: [pmr(...A), pmr(...B)], pmp: [pmp(...A), pmp(...B)],
    margem: [margem(...A), margem(...B)],
  };
  ind.ciclo = [ind.pmr[0] - ind.pmp[0], ind.pmr[1] - ind.pmp[1]];

  const cr26 = d.cr.filter((r) => r.competencia.startsWith("2026"));
  const fat26 = soma(cr26, (r) => r.valor);
  const topCli = agrupar(cr26, "cliente", (r) => r.valor);
  const top5 = soma(topCli.slice(0, 5), (x) => x.valor) / fat26;
  const abertoR = d.cr.filter((r) => ["A vencer", "Vencido", "Em cobrança"].includes(r.status));
  const aReceber = soma(abertoR, aberto);
  const aPagar = soma(d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status) && r.data_vencimento <= "2027-02-28"), (r) => r.valor);
  const inad = soma(d.cr.filter((r) => r.status === "Em cobrança"), aberto);
  const emCobranca = soma(d.rec.filter((r) => !["Recuperado", "Perda"].includes(r.status)), (r) => r.valor_original - r.valor_recuperado);
  const receitaMensal = media(["2026-09", "2026-10", "2026-11"].map((m) => soma(d.cr.filter((r) => r.competencia === m), (r) => r.valor)));

  return { real, caixa, cen, runway, saidaMedia, cobertura, ind, fat26, topCli, top5, abertoR, aReceber, aPagar, inad, emCobranca, receitaMensal };
}

/* simulação "E se?" a partir de um cenário */
function simular(d, m, cenario, p) {
  const base = m.cen(cenario);
  const extraRec = (m.emCobranca * (p.rec - REC_PADRAO[cenario])) / 100 / HORIZONTE.length;
  let saldo = base[0]?.saldo_inicial ?? m.caixa;
  return base.map((x, i) => {
    const futuro = x.mes >= "2027-01";
    let ent = Number(x.entradas), sai = Number(x.saidas);
    if (futuro) ent *= 1 + p.receita / 100;
    ent += extraRec;
    if (x.mes === "2027-01") ent += (m.receitaMensal * p.prazo) / 30;
    if (futuro) {
      const lic = x.mes === "2027-01" ? LICENCA : 0;
      sai = (sai - lic) * (1 - p.corte / 100) + lic;
    }
    if (p.parcelas > 1) {
      if (x.mes === "2027-01") sai -= LICENCA - LICENCA / p.parcelas;
      else if (i >= 2 && i < 1 + p.parcelas) sai += LICENCA / p.parcelas;
    }
    const ini = saldo; saldo = saldo + ent - sai;
    return { mes: x.mes, nome: mesNome(x.mes), entradas: ent, saidas: sai, saldo_inicial: ini, saldo, original: x.saldo };
  });
}
const NEUTRO = (c) => ({ rec: REC_PADRAO[c], parcelas: 1, corte: 0, receita: 0, prazo: 0 });
const menorDe = (serie) => serie.reduce((a, b) => (b.saldo < a.saldo ? b : a), serie[0]);
const mesCritico = (serie) => runwayDe(serie).mes || menorDe(serie).mes;
const ganho = (sim, orig, mes) => { const a = sim.find((x) => x.mes === mes)?.saldo ?? 0, b = orig.find((x) => x.mes === mes)?.saldo ?? 0; const g = a - b; return Math.abs(g) < 500 ? 0 : g; };
const comSinal = (v) => (v > 0 ? "+" : "") + curto(v);
const ACOES = [
  { id: "lic", p: { parcelas: 6 }, titulo: () => T("Parcelar a renovação de licenças em 6x", "Split the license renewal into 6 payments"),
    texto: () => T("Tira R$ 533 mil da saída de janeiro e dilui o pagamento até junho.", "Takes R$ 533K out of January and spreads the payment to June.") },
  { id: "rec", p: { rec: 30 }, deltaRec: 20, titulo: () => T("Recuperar mais 20% da carteira em cobrança", "Recover 20% more of the overdue portfolio"),
    texto: () => T("Usando a fila de cobrança para atacar primeiro quem tem mais chance de pagar.", "Using the collection queue to start with the clients most likely to pay.") },
  { id: "prazo", p: { prazo: 10 }, titulo: () => T("Encurtar o prazo de recebimento em 10 dias", "Shorten collection terms by 10 days"),
    texto: () => T("Antecipa parte da receita de um mês inteiro para janeiro.", "Pulls part of a full month's revenue forward into January.") },
  { id: "corte", p: { corte: 8 }, titulo: () => T("Cortar 8% das despesas a partir de janeiro", "Cut spending by 8% from January"),
    texto: () => T("Revisando contratos de terceirizados e cloud, as maiores linhas de gasto.", "By reviewing contractor and cloud contracts, the largest spending lines.") },
];
const paramsDaAcao = (cenario, a) => ({ ...NEUTRO(cenario), ...a.p, ...(a.deltaRec ? { rec: REC_PADRAO[cenario] + a.deltaRec } : {}) });
const planoCompleto = (cenario) => ({ ...NEUTRO(cenario), parcelas: 6, rec: REC_PADRAO[cenario] + 20, prazo: 10, corte: 8 });

/* fila de cobrança com nota de risco */
const PROB = { A: 0.9, B: 0.7, C: 0.45, D: 0.15 };
function filaCobranca(d) {
  const porCli = {};
  d.cr.forEach((r) => { (porCli[r.cliente_id] ??= []).push(r); });
  const graves = new Set(d.rec.filter((r) => ["Jurídico", "Baixa como perda"].includes(r.etapa)).map((r) => r.cliente_id));
  return Object.entries(porCli).map(([id, lista]) => {
    const vencidas = lista.filter((r) => ["Vencido", "Em cobrança"].includes(r.status));
    const emAberto = soma(vencidas, aberto);
    if (!emAberto) return null;
    const maior = Math.max(...vencidas.map((r) => r.dias_atraso));
    const pagas = lista.filter((r) => r.data_recebimento);
    const atrasoHist = pagas.length ? pagas.filter((r) => r.status !== "Recebido").length / pagas.length : 0;
    const nota = graves.has(id) || maior > 150 ? "D" : maior > 60 ? "C" : atrasoHist > 0.3 || maior > 30 ? "B" : "A";
    const acao = { A: T("Lembrete por e-mail", "Email reminder"), B: T("Ligar esta semana", "Call this week"), C: T("Propor acordo", "Offer a payment plan"), D: T("Protesto ou jurídico", "Protest or legal") }[nota];
    return { id, cliente: lista[0].cliente, nota, emAberto, maior, titulos: vencidas.length, esperado: emAberto * PROB[nota], acao };
  }).filter(Boolean).sort((a, b) => b.esperado - a.esperado);
}

/* =========================================================
   App
   ========================================================= */
export default function App() {
  const [sessao, setSessao] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [telaLogin, setTelaLogin] = useState(false);
  const [lang, setLang] = useState(() => { try { return localStorage.getItem("getit-lang") || "pt"; } catch { return "pt"; } });
  LANG = lang;
  const trocaLang = (l) => { setLang(l); try { localStorage.setItem("getit-lang", l); } catch { /* sem armazenamento */ } };
  useEffect(() => { document.documentElement.lang = lang === "en" ? "en" : "pt-BR"; }, [lang]);
  useEffect(() => {
    if (!configurado) { setCarregando(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); setCarregando(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSessao(s); if (s) setTelaLogin(false); });
    return () => sub.subscription.unsubscribe();
  }, []);
  if (!configurado) return <Tela texto={T("Configure VITE_SUPABASE_URL e VITE_SUPABASE_KEY na Vercel para carregar os dados.", "Set VITE_SUPABASE_URL and VITE_SUPABASE_KEY on Vercel to load the data.")} />;
  if (carregando) return <Tela texto={T("Abrindo o painel...", "Opening the dashboard...")} />;
  if (telaLogin && !sessao) return <Login onVoltar={() => setTelaLogin(false)} />;
  return <Painel key={lang} lang={lang} trocaLang={trocaLang} email={sessao?.user?.email} onEntrar={() => setTelaLogin(true)} />;
}

function Tela({ texto }) {
  return <div className="tela"><img src={logoClaro} alt="Get IT" height="44" /><p>{texto}</p></div>;
}

function Login({ onVoltar }) {
  const [email, setEmail] = useState(""), [senha, setSenha] = useState("");
  const [erro, setErro] = useState(""), [enviando, setEnviando] = useState(false);
  const entrar = async (e) => {
    e.preventDefault(); setEnviando(true); setErro("");
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) setErro(T("E-mail ou senha não conferem. Confira os dados e tente de novo.", "Email or password don't match. Check them and try again."));
    setEnviando(false);
  };
  return (
    <div className="login">
      <div className="login-arte" aria-hidden="true">
        <svg viewBox="0 0 600 600"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#C9A96E" stopOpacity=".35" /><stop offset="1" stopColor="#C9A96E" stopOpacity="0" /></radialGradient></defs>
          <circle cx="300" cy="300" r="300" fill="url(#g)" />
          {[60, 110, 160, 210, 260].map((r) => <circle key={r} cx="300" cy="300" r={r} fill="none" stroke="#C9A96E" strokeOpacity=".18" />)}
        </svg>
      </div>
      <form className="login-card" onSubmit={entrar}>
        <img src={logoClaro} alt="Get IT" height="40" />
        <h1>{T("Área restrita", "Restricted area")}</h1>
        <p className="suave">{T("Entre para acessar a gestão financeira completa.", "Sign in to access full financial management.")}</p>
        <label>E-mail<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>{T("Senha", "Password")}<input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn-ouro" disabled={enviando}>{enviando ? T("Entrando...", "Signing in...") : T("Entrar", "Sign in")}</button>
        <button type="button" className="btn-texto" onClick={onVoltar}>{T("Voltar ao painel", "Back to dashboard")}</button>
      </form>
    </div>
  );
}

/* ícones do menu */
const I = {
  visao: <path d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z" />,
  sim: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4" fill="none" strokeWidth="1.8" />,
  receber: <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" fill="none" strokeWidth="1.8" />,
  pagar: <path d="M12 21V9m0 0l-4 4m4-4l4 4M4 7V5a2 2 0 012-2h12a2 2 0 012 2v2" fill="none" strokeWidth="1.8" />,
  inad: <path d="M12 9v4m0 4h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" fill="none" strokeWidth="1.8" />,
  caixa: <path d="M3 17l5-5 4 4 8-9M14 7h6v6" fill="none" strokeWidth="1.8" />,
  relatorio: <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" fill="none" strokeWidth="1.8" />,
  dre: <path d="M5 20V10M10 20V4M15 20v-7M20 20V8M3 20h18" fill="none" strokeWidth="1.8" />,
  contratos: <path d="M6 3h9l4 4v14H6zM9 12h7M9 16h5M9 8h3" fill="none" strokeWidth="1.8" />,
  importar: <path d="M12 15V3m0 0l-4 4m4-4l4 4M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4" fill="none" strokeWidth="1.8" />,
  orc: <path d="M4 20V6M10 20V10M16 20V4M3 20h18M14 7l3-3 3 3" fill="none" strokeWidth="1.8" />,
  aprov: <path d="M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" fill="none" strokeWidth="1.8" />,
  conc: <path d="M4 10h16M4 10l3-3M4 10l3 3M20 15H4m16 0l-3-3m3 3l-3 3" fill="none" strokeWidth="1.8" />,
  aud: <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5M11 8v4l2 2" fill="none" strokeWidth="1.8" />,
};
const GRUPOS = () => [[T("Gestão", "Management"), ["visao", "sim", "dre", "orc", "contratos"]], [T("Operação", "Operations"), ["receber", "pagar", "aprov", "conc", "inad", "caixa"]], [T("Dados e controle", "Data and control"), ["importar", "aud"]]];
const ABAS = () => [
  { id: "visao", nome: T("Visão geral", "Overview") }, { id: "sim", nome: T("Simulador", "Simulator") },
  { id: "dre", nome: T("Resultado (DRE)", "Income statement") }, { id: "orc", nome: T("Orçamento", "Budget") }, { id: "aprov", nome: T("Aprovações", "Approvals") },
  { id: "conc", nome: T("Conciliação bancária", "Bank reconciliation") }, { id: "aud", nome: T("Auditoria e acessos", "Audit and access") }, { id: "contratos", nome: T("Contratos", "Contracts") }, { id: "importar", nome: T("Importar dados", "Import data") },
  { id: "receber", nome: T("Contas a receber", "Receivables") }, { id: "pagar", nome: T("Contas a pagar", "Payables") },
  { id: "inad", nome: T("Inadimplência", "Collections") }, { id: "caixa", nome: T("Fluxo de caixa", "Cash flow") },
];
const TITULOS = () => ({
  visao: [T("Visão geral", "Overview"), T("Como está o caixa da Get IT hoje e para onde ele vai.", "Where Get IT's cash stands today and where it's heading.")],
  sim: [T("Simulador", "Simulator"), T("Teste decisões e veja na hora o efeito no caixa.", "Test decisions and see the cash impact instantly.")],
  receber: [T("Contas a receber", "Receivables"), T("Faturamento, recebimentos e o que ainda está em aberto.", "Billing, collections and what is still open.")],
  pagar: [T("Contas a pagar", "Payables"), T("Para onde vai o dinheiro e o que vence nas próximas semanas.", "Where the money goes and what's due in the coming weeks.")],
  inad: [T("Inadimplência e recuperação", "Collections and recovery"), T("Quanto está em cobrança, quem cobrar primeiro e quanto já voltou.", "What's overdue, who to chase first and what has come back.")],
  caixa: [T("Fluxo de caixa", "Cash flow"), T("Saldo realizado e a projeção até junho de 2027 em três cenários.", "Actual balance and the projection to June 2027 in three scenarios.")],
  dre: [T("Resultado (DRE)", "Income statement"), T("Receita, margens, EBITDA e lucro, com centros de custo e linhas de serviço.", "Revenue, margins, EBITDA and profit, by cost center and service line.")],
  contratos: [T("Contratos", "Contracts"), T("Quanto da receita já está garantida, o que vence e o que foi perdido.", "How much revenue is locked in, what's expiring and what was lost.")],
  orc: [T("Orçamento", "Budget"), T("Orçado × realizado por centro de custo, mês a mês.", "Budget vs actual by cost center, month by month.")],
  aprov: [T("Aprovações", "Approvals"), T("Pagamentos passam pela alçada certa antes de sair do caixa.", "Payments go through the right approval level before cash goes out.")],
  conc: [T("Conciliação bancária", "Bank reconciliation"), T("O extrato do banco conferido com o que está lançado no sistema.", "The bank statement checked against what is booked in the system.")],
  aud: [T("Auditoria e acessos", "Audit and access"), T("Quem alterou o quê, quando, e o que cada perfil pode fazer.", "Who changed what and when, and what each role can do.")],
  importar: [T("Importar dados", "Import data"), T("Atualize a base com uma planilha. O sistema confere tudo antes de gravar.", "Update the data with a spreadsheet. Everything is checked before saving.")],
});
const ICONE_ABA = { visao: "barras", sim: "estavel", receber: "ok", pagar: "relogio", inad: "alerta", caixa: "sobe", dre: "barras", contratos: "ampulheta", importar: "ok", orc: "estavel", aprov: "ok", conc: "relogio", aud: "barras" };

function Painel({ lang, trocaLang, email, onEntrar }) {
  const [aba, setAba] = useState("visao");
  const [relatorio, setRelatorio] = useState(false);
  const [simIni, setSimIni] = useState(null);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");
  const carregar = async () => {
    const t = ["clientes", "fornecedores", "contas_receber", "contas_pagar", "recuperacao_credito", "fluxo_caixa", "contratos", "lancamentos_contabeis", "movimentacoes_caixa",
      "orcamento", "extrato_bancario", "solicitacoes_pagamento", "auditoria", "perfis"];
    const ler = async (n) => { let todos = [], de = 0; for (;;) { const r = await supabase.from(n).select("*").range(de, de + 999); if (r.error) return r; todos = todos.concat(r.data); if (r.data.length < 1000) return { data: todos }; de += 1000; } };
    const res = await Promise.all(t.map(ler));
    const f = res.find((r) => r.error);
    if (f) { setErro(f.error.message); return; }
    const [cli, forn, cr, cp, rec, proj, ct, lanc, movs, orc, extrato, sol, aud, perfis] = res.map((r) => r.data);
    const nc = Object.fromEntries(cli.map((c) => [c.id, c.nome])), seg = Object.fromEntries(cli.map((c) => [c.id, c.segmento]));
    const nf = Object.fromEntries(forn.map((x) => [x.id, x.nome]));
    const crPorId = Object.fromEntries(cr.map((r) => [r.id, r]));
    setD({
      cli, forn, crPorId, lanc, movs, proj, fluxo: montarFluxo(cr, cp, movs, proj), orc, sol, perfis,
      extrato: [...extrato].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id)),
      aud: [...aud].sort((a, b) => String(b.quando).localeCompare(String(a.quando)) || b.id - a.id),
      ct: ct.map((c) => ({ ...c, cliente: nc[c.cliente_id] })),
      cr: cr.map((r) => ({ ...r, cliente: nc[r.cliente_id], segmento: seg[r.cliente_id] })),
      cp: cp.map((r) => ({ ...r, fornecedor: nf[r.fornecedor_id] })),
      rec: rec.map((r) => ({ ...r, cliente: nc[r.cliente_id] })),
    });
  };
  useEffect(() => { carregar(); }, []); // eslint-disable-line
  const m = useMemo(() => (d ? calcular(d) : null), [d]);
  const meuPerfil = d && email ? d.perfis.find((p) => p.email?.toLowerCase() === email.toLowerCase()) : null;
  const papel = email ? meuPerfil?.papel || "Sem perfil" : "Visitante";
  const ir = (a, extra) => { setAba(a); if (extra) setSimIni(extra); window.scrollTo({ top: 0 }); };
  if (relatorio && d) return <Relatorio d={d} m={m} onVoltar={() => setRelatorio(false)} />;
  const [titulo, sub] = TITULOS()[aba];
  return (
    <div className="app">
      <aside className="lateral">
        <img src={logoEscuro} alt="Get IT" className="marca" />
        <nav aria-label={T("Seções", "Sections")}>
          {GRUPOS().map(([g, ids]) => (
            <div className="grupo-menu" key={g}><p className="grupo-nome">{g}</p>
              {ABAS().filter((a) => ids.includes(a.id)).map((a) => (
                <button key={a.id} className={a.id === aba ? "ativo" : ""} aria-current={a.id === aba ? "page" : undefined} onClick={() => ir(a.id)}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor">{I[a.id]}</svg>
                  <span>{a.nome}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button className="btn-relatorio" onClick={() => d && setRelatorio(true)} disabled={!d}>
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor">{I.relatorio}</svg>
          {T("Relatório para o conselho", "Board report")}
        </button>
        <BotaoExcel d={d} m={m} />
        <div className="conta">
          <div className="idioma" role="group" aria-label={T("Idioma", "Language")}>
            <button className={lang === "pt" ? "ativo" : ""} onClick={() => trocaLang("pt")}>PT</button>
            <button className={lang === "en" ? "ativo" : ""} onClick={() => trocaLang("en")}>EN</button>
          </div>
          {email ? <><p className="email">{email}</p><button className="btn-linha" onClick={() => supabase.auth.signOut()}>{T("Sair", "Sign out")}</button></>
            : <><p className="suave">{T("Modo visitante, só leitura.", "Guest mode, read only.")}</p><button className="btn-linha" onClick={onEntrar}>{T("Entrar", "Sign in")}</button></>}
        </div>
      </aside>
      <main className="conteudo">
        <header className="topo">
          <div className="topo-titulo">
            <span className="topo-icone" key={aba}><IconeAnimado tipo={ICONE_ABA[aba]} tam={30} /></span>
            <div><h1>{titulo}</h1><p className="suave">{sub}</p></div>
          </div>
          <div className="topo-dir"><div className="selo"><span className="ponto" />{T("Dados fictícios, posição de 01/12/2026", "Fictional data, as of 12/01/2026")}</div>{d && <Alertas d={d} m={m} ir={ir} />}</div>
        </header>
        {erro && <div className="aviso-erro" role="alert">{T("Não foi possível ler os dados", "Couldn't load the data")} ({erro}). {T("Recarregue a página em alguns instantes.", "Reload the page in a moment.")}</div>}
        {!d && !erro && <div className="esqueleto"><div /><div /><div /></div>}
        {d && aba === "visao" && <Visao d={d} m={m} ir={ir} />}
        {d && aba === "sim" && <Simulador d={d} m={m} inicial={simIni} limpaInicial={() => setSimIni(null)} />}
        {d && aba === "receber" && <Receber d={d} />}
        {d && aba === "pagar" && <Pagar d={d} />}
        {d && aba === "inad" && <Inad d={d} />}
        {d && aba === "caixa" && <Caixa d={d} />}
        {d && aba === "dre" && <Resultado d={d} />}
        {d && aba === "contratos" && <Contratos d={d} />}
        {d && aba === "importar" && <Importar d={d} logado={!!email && podeLancar(papel)} onEntrar={onEntrar} recarregar={carregar} />}
        {d && aba === "orc" && <Orcamento d={d} />}
        {d && aba === "aprov" && <Aprovacoes d={d} papel={papel} nome={meuPerfil ? `${meuPerfil.nome} (${meuPerfil.papel})` : email} logado={!!email} recarregar={carregar} />}
        {d && aba === "conc" && <Conciliacao d={d} logado={!!email} papel={papel} recarregar={carregar} />}
        {d && aba === "aud" && <Auditoria d={d} logado={!!email} />}
        <footer className="rodape"><p>© 2026 Fernanda Gasparete. {T("Todos os direitos reservados. Proibida a cópia ou o uso deste projeto, no todo ou em parte, sem autorização da autora.", "All rights reserved. Copying or using this project, in whole or in part, without the author's permission is prohibited.")}</p>
          <p>{T("Get IT é uma empresa fictícia e os dados são fictícios. Projeto de portfólio feito com React, Supabase e Vercel.", "Get IT is a fictional company and all data is fictional. Portfolio project built with React, Supabase and Vercel.")}</p></footer>
      </main>
    </div>
  );
}

/* =========================================================
   Peças visuais
   ========================================================= */
const TIPO_STATUS = {
  "Recebido": "ok", "Pago": "ok", "Recuperado": "ok", "A vencer": "relogio", "Em negociação": "relogio",
  "Recebido com atraso": "ampulheta", "Pago com atraso": "ampulheta", "Acordo em andamento": "ampulheta",
  "Vencido": "alerta", "Em cobrança": "alerta", "Perda": "alerta", "Em cobrança judicial": "alerta",
};
function IconeAnimado({ tipo, tam = 40 }) {
  const p = { width: tam, height: tam, viewBox: "0 0 48 48", fill: "none", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (tipo === "ok") return <svg {...p} className="ia ia-ok"><circle cx="24" cy="24" r="19" className="ia-anel" /><path d="M15 25l6 6 12-13" className="ia-traco" /></svg>;
  if (tipo === "relogio") return <svg {...p} className="ia ia-relogio"><circle cx="24" cy="24" r="18" className="ia-anel" /><path d="M24 24V13" className="ia-ponteiro" /><path d="M24 24h7" className="ia-ponteiro2" /></svg>;
  if (tipo === "ampulheta") return <svg {...p} className="ia ia-ampulheta"><g className="ia-gira"><path d="M15 8h18M15 40h18M17 8c0 10 14 10 14 16S17 30 17 40M31 8c0 10-14 10-14 16s14 6 14 16" /></g></svg>;
  if (tipo === "alerta") return <svg {...p} className="ia ia-alerta"><g className="ia-treme"><path d="M24 7L4 41h40L24 7z" /><path d="M24 19v10M24 35v.5" /></g></svg>;
  if (tipo === "sobe") return <svg {...p} className="ia ia-sobe"><path d="M6 36l12-12 8 8 16-18" className="ia-traco" /><path d="M32 14h10v10" className="ia-traco" /></svg>;
  if (tipo === "desce") return <svg {...p} className="ia ia-desce"><path d="M6 12l12 12 8-8 16 18" className="ia-traco" /><path d="M32 34h10V24" className="ia-traco" /></svg>;
  if (tipo === "estavel") return <svg {...p} className="ia ia-estavel"><path d="M6 30c6-8 10-8 16-2s10 6 20-4" className="ia-traco" /></svg>;
  return <svg {...p} className="ia ia-barras"><rect x="8" y="22" width="7" height="18" rx="2" /><rect x="20.5" y="12" width="7" height="28" rx="2" /><rect x="33" y="17" width="7" height="23" rx="2" /></svg>;
}
function ChipFiltro({ status, qtd, total, rotulo }) {
  const tipo = status ? TIPO_STATUS[status] || "lista" : "lista";
  return (
    <div className={"chip-filtro t-" + tipo} key={status || "todos"}>
      <IconeAnimado tipo={tipo} tam={34} />
      <div><b>{qtd} {rotulo}</b><span>{status ? T(`com status ${status.toLowerCase()}`, `with status ${tr(status).toLowerCase()}`) : T("em todos os status", "across all statuses")}, {curto(total)}</span></div>
    </div>
  );
}
function Kpi({ titulo, valor, nota, tom, formato }) {
  return (
    <div className={"kpi" + (tom ? " " + tom : "")}>
      <p className="kpi-t">{titulo}</p>
      <p className="kpi-v"><Contador valor={valor} formato={formato} /></p>
      {nota && <p className="kpi-n">{nota}</p>}
    </div>
  );
}
function Bloco({ titulo, nota, children, classe = "", acao }) {
  return (
    <section className={"bloco " + classe}>
      {(titulo || nota) && <div className="bloco-cab"><div><h2>{titulo}</h2>{nota && <p className="suave">{nota}</p>}</div>{acao}</div>}
      {children}
    </section>
  );
}
function Dica({ active, payload, label, fmt = brl }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="dica">
      {label && <p className="dica-t">{label}</p>}
      {payload.filter((p) => p.value != null && !Array.isArray(p.value)).map((p) => (
        <p key={p.dataKey || p.name}><span style={{ background: p.color || p.payload?.fill }} />{tr(p.name)}<b>{fmt(p.value)}</b></p>
      ))}
    </div>
  );
}
const eixo = { tick: { fill: C.cinza, fontSize: 11 }, axisLine: false, tickLine: false };
const Status = ({ s }) => <span className={"pilula " + s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s/g, "-")}>{tr(s)}</span>;
function Filtro({ rotulo, valor, opcoes, onChange }) {
  return (
    <label className="filtro"><span>{rotulo}</span>
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">{T("Todos", "All")}</option>{opcoes.map((o) => <option key={o} value={o}>{tr(o)}</option>)}
      </select>
    </label>
  );
}
function Tabela({ colunas, linhas }) {
  const [lim, setLim] = useState(25);
  return (
    <div className="tabela">
      <table>
        <thead><tr>{colunas.map((c) => <th key={c.t} className={c.n ? "num" : ""}>{c.t}</th>)}</tr></thead>
        <tbody>{linhas.slice(0, lim).map((l, i) => <tr key={l.id || i}>{colunas.map((c) => <td key={c.t} className={c.n ? "num" : ""}>{c.f(l)}</td>)}</tr>)}</tbody>
      </table>
      {!linhas.length && <p className="vazio">{T("Nenhum lançamento com esses filtros. Troque ou limpe um filtro para ver resultados.", "Nothing matches these filters. Change or clear a filter to see results.")}</p>}
      {linhas.length > lim && <button className="btn-linha mais" onClick={() => setLim(lim + 50)}>{T("Mostrar mais", "Show")} {Math.min(50, linhas.length - lim)} {T("de", "more of")} {linhas.length - lim}</button>}
    </div>
  );
}
function Barras({ itens, cor = C.ouro, fmt = curto, total, onItem }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className={"barras" + (onItem ? " clicavel" : "")}>
      {itens.map((i) => {
        const conteudo = <>
          <div className="barras-l"><span>{tr(i.nome)}</span><b>{fmt(i.valor)}{total ? <em> {pct(i.valor / total)}</em> : null}</b></div>
          <div className="barras-trilho"><div style={{ width: `${(i.valor / max) * 100}%`, background: cor }} /></div>
        </>;
        return <li key={i.nome}>{onItem ? <button onClick={() => onItem(i.nome)}>{conteudo}</button> : conteudo}</li>;
      })}
    </ul>
  );
}
const Legenda = ({ itens }) => <div className="legenda">{itens.map(([n, c, tr2]) => <span key={n}><i style={{ background: c, opacity: tr2 ? 0.6 : 1 }} />{n}</span>)}</div>;
const Seta = ({ atual, antes, melhorSobe, fmt }) => {
  const dif = atual - antes; if (Math.abs(dif) < 1e-9 || /^0([,.]0+)?\b/.test(fmt(Math.abs(dif)))) return <span className="seta neutra">{T("estável", "stable")}</span>;
  const bom = melhorSobe ? dif > 0 : dif < 0;
  return <span className={"seta " + (bom ? "boa" : "ruim")}>{dif > 0 ? "▲" : "▼"} {fmt(Math.abs(dif))}</span>;
};

/* período (de / até) */
const PRESETS = () => [[T("Tudo", "All"), null, null], ["2026", "2026-01", "2026-12"], [T("Últimos 3 meses", "Last 3 months"), "2026-09", "2026-11"], [T("Este mês", "This month"), "2026-12", "2026-12"]];
function usePeriodo(linhasTodas, campoVenc) {
  const meses = useMemo(() => [...new Set(linhasTodas.flatMap((r) => [r.competencia, r[campoVenc].slice(0, 7)]))].sort(), [linhasTodas, campoVenc]);
  const [p, setP] = useState({ base: "vencimento", de: meses[0], ate: meses.at(-1) });
  const filtra = (r) => { const mm = p.base === "competencia" ? r.competencia : r[campoVenc].slice(0, 7); return mm >= p.de && mm <= p.ate; };
  return { p, setP, meses, filtra };
}
function Periodo({ p, setP, meses, rotuloBase }) {
  const aplica = ([, de, ate]) => setP({ ...p, de: de || meses[0], ate: ate || meses.at(-1) });
  const ativo = PRESETS().find(([, de, ate]) => (de || meses[0]) === p.de && (ate || meses.at(-1)) === p.ate)?.[0];
  return (
    <div className="periodo">
      <div className="periodo-linha">
        <div className="segmentos" role="group" aria-label={T("Atalhos de período", "Period shortcuts")}>
          {PRESETS().map((x) => <button key={x[0]} className={ativo === x[0] ? "ativo" : ""} onClick={() => aplica(x)}>{x[0]}</button>)}
        </div>
        <label className="filtro mini"><span>{T("De", "From")}</span>
          <select value={p.de} onChange={(e) => setP({ ...p, de: e.target.value, ate: e.target.value > p.ate ? e.target.value : p.ate })}>{meses.map((x) => <option key={x} value={x}>{mesNome(x)}</option>)}</select>
        </label>
        <label className="filtro mini"><span>{T("Até", "To")}</span>
          <select value={p.ate} onChange={(e) => setP({ ...p, ate: e.target.value, de: e.target.value < p.de ? e.target.value : p.de })}>{meses.map((x) => <option key={x} value={x}>{mesNome(x)}</option>)}</select>
        </label>
        <div className="segmentos" role="group" aria-label={T("Data usada no filtro", "Date used by the filter")}>
          <button className={p.base === "vencimento" ? "ativo" : ""} onClick={() => setP({ ...p, base: "vencimento" })}>{T("Por vencimento", "By due date")}</button>
          <button className={p.base === "competencia" ? "ativo" : ""} onClick={() => setP({ ...p, base: "competencia" })}>{T("Por competência", "By accrual month")}</button>
        </div>
      </div>
      <p className="periodo-texto">{T("Mostrando", "Showing")} {rotuloBase} {p.base === "vencimento" ? T("com vencimento", "due") : T("com competência", "accrued")} {T("de", "from")} <b>{mesNome(p.de)}</b> {T("a", "to")} <b>{mesNome(p.ate)}</b></p>
    </div>
  );
}

/* gaveta com os títulos */
function Gaveta({ aberta, titulo, sub, linhas, colunas, onFechar }) {
  useEffect(() => {
    if (!aberta) return;
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberta, onFechar]);
  if (!aberta) return null;
  return (
    <div className="gaveta-fundo" onClick={onFechar}>
      <aside className="gaveta" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="gaveta-cab">
          <div><h2>{titulo}</h2><p className="suave">{sub}</p></div>
          <button className="fechar" onClick={onFechar} aria-label={T("Fechar", "Close")}>×</button>
        </div>
        <Tabela linhas={linhas} colunas={colunas} />
      </aside>
    </div>
  );
}
const COLS_TITULOS = () => [
  { t: "NF", f: (r) => r.nf ?? "—" }, { t: T("Cliente", "Client"), f: (r) => r.cliente }, { t: T("Vencimento", "Due date"), f: (r) => data(r.data_vencimento) },
  { t: T("Atraso", "Days late"), n: 1, f: (r) => (r.dias_atraso ? `${r.dias_atraso} ${T("dias", "days")}` : "—") }, { t: T("Valor", "Amount"), n: 1, f: (r) => brl(r.valor) },
  { t: T("Recuperado", "Recovered"), n: 1, f: (r) => brl(r.recuperado ?? r.valor_recebido) }, { t: T("Etapa", "Stage"), f: (r) => (r.etapa ? tr(r.etapa) : "—") }, { t: "Status", f: (r) => <Status s={r.status} /> },
];

/* gráfico do caixa com leque de cenários */
const CENARIOS_COR = { Otimista: C.verde, Base: C.escuro, Pessimista: C.coral };
function serieCaixa(fluxo) {
  const mm = {};
  const p = (mes) => (mm[mes] ??= { mes, nome: mesNome(mes) });
  fluxo.forEach((f) => { p(f.mes)[f.cenario] = Number(f.saldo_final); });
  const ult = fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes)).at(-1);
  if (ult) ["Otimista", "Base", "Pessimista"].forEach((c) => (mm[ult.mes][c] = Number(ult.saldo_final)));
  return Object.values(mm).sort((a, b) => a.mes.localeCompare(b.mes)).map((x) => ({ ...x, faixa: x.Otimista != null ? [x.Pessimista, x.Otimista] : null }));
}
function GraficoCaixa({ fluxo, altura = 340, destaque }) {
  const serie = serieCaixa(fluxo);
  const corte = fluxo.filter((f) => f.tipo === "Realizado").map((f) => f.mes).sort().at(-1);
  const op = (c) => (!destaque || destaque === c ? 1 : 0.18);
  const larg = (c, n) => (destaque === c ? 3.2 : n);
  const ult = serie.at(-1), vDest = destaque ? ult?.[destaque] : null;
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <ComposedChart data={serie} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gReal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.ouro} stopOpacity=".32" /><stop offset="1" stopColor={C.ouro} stopOpacity="0" /></linearGradient>
          <linearGradient id="gFaixa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.ouroClaro} stopOpacity=".35" /><stop offset="1" stopColor={C.coral} stopOpacity=".14" /></linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={C.linha} />
        <XAxis dataKey="nome" {...eixo} />
        <YAxis {...eixo} tickFormatter={curto} width={78} />
        <Tooltip content={<Dica />} />
        <ReferenceLine y={0} stroke={C.coral} strokeDasharray="3 5" strokeOpacity=".7" />
        {corte && <ReferenceLine x={mesNome(corte)} stroke={C.cinza} strokeDasharray="2 4" label={{ value: T("hoje", "today"), fill: C.cinza, fontSize: 11, position: "insideTopRight" }} />}
        <Area dataKey="faixa" name={T("Faixa de cenários", "Scenario range")} stroke="none" fill="url(#gFaixa)" fillOpacity={destaque ? 0.45 : 1} isAnimationActive={false} />
        <Area dataKey="Realizado" name="Realizado" stroke={C.ouro} strokeWidth={2.5} fill="url(#gReal)" isAnimationActive={false} dot={false} />
        <Line dataKey="Otimista" name="Otimista" stroke={C.verde} strokeOpacity={op("Otimista")} strokeWidth={larg("Otimista", 1.5)} strokeDasharray={destaque === "Otimista" ? "0" : "4 4"} dot={false} isAnimationActive={false} />
        <Line dataKey="Base" name="Base" stroke={C.escuro} strokeOpacity={op("Base")} strokeWidth={larg("Base", 2.5)} dot={false} isAnimationActive={false} />
        <Line dataKey="Pessimista" name="Pessimista" stroke={C.coral} strokeOpacity={op("Pessimista")} strokeWidth={larg("Pessimista", 1.5)} strokeDasharray={destaque === "Pessimista" ? "0" : "4 4"} dot={false} isAnimationActive={false} />
        {vDest != null && <ReferenceDot x={ult.nome} y={vDest} r={6} fill={CENARIOS_COR[destaque]} stroke="#fff" strokeWidth={2} label={{ value: curto(vDest), position: "left", fill: CENARIOS_COR[destaque], fontSize: 13, fontWeight: 700 }} />}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/* =========================================================
   Visão geral
   ========================================================= */
function Resumo({ d, m, ir }) {
  const rp = m.runway.Pessimista;
  const comPlano = simular(d, m, "Pessimista", planoCompleto("Pessimista"));
  const planoOk = !runwayDe(comPlano).mes;
  const frases = [
    { tipo: "ok", txt: T(<>O caixa fechou novembro em <b>{curto(m.caixa)}</b> e, no cenário base, chega a junho com <b>{curto(m.cen("Base").at(-1)?.saldo)}</b>.</>,
      <>Cash closed November at <b>{curto(m.caixa)}</b> and, in the base case, reaches June at <b>{curto(m.cen("Base").at(-1)?.saldo)}</b>.</>) },
    rp.mes ? { tipo: "alerta", txt: T(<>No pior cenário, com perda de contratos, queda de receita e a renovação de licenças de R$ 640 mil em janeiro, o caixa <b>fica negativo em {mesNome(rp.mes)}</b>.</>,
      <>In the worst case, with lost contracts, lower revenue and the R$ 640K license renewal in January, cash <b>turns negative in {mesNome(rp.mes)}</b>.</>) } : null,
    planoOk
      ? { tipo: "sobe", txt: T(<>Com o plano de 4 ações (cobrar <b>{curto(m.emCobranca)}</b> em atraso, parcelar licenças, encurtar prazos e cortar 8% das despesas), o caixa <b>fica positivo mesmo no pior cenário</b>.</>,
        <>With a 4-step plan (collect part of the <b>{curto(m.emCobranca)}</b> overdue, split the license payment, shorten terms and cut spending 8%), cash <b>stays positive even in the worst case</b>.</>) }
      : { tipo: "sobe", txt: T(<>Há <b>{curto(m.emCobranca)}</b> em cobrança. O plano de ação melhora o menor saldo do pior cenário para <b>{curto(menorDe(comPlano).saldo)}</b>.</>,
        <>There is <b>{curto(m.emCobranca)}</b> in collection. The action plan lifts the worst-case lowest balance to <b>{curto(menorDe(comPlano).saldo)}</b>.</>) },
  ].filter(Boolean);
  return (
    <section className="resumo">
      <div className="resumo-cab"><h2>{T("Resumo executivo", "Executive summary")}</h2>
        <button className="btn-linha" onClick={() => ir("sim", { cenario: "Pessimista", plano: true })}>{T("Ver o plano no simulador", "See the plan in the simulator")}</button></div>
      <ul>{frases.map((f, i) => <li key={i} className={"r-" + f.tipo}><IconeAnimado tipo={f.tipo} tam={26} /><p>{f.txt}</p></li>)}</ul>
    </section>
  );
}
function Runway({ m }) {
  const rp = m.runway.Pessimista;
  return (
    <div className="runway">
      <p className="kpi-t">{T("Runway de caixa", "Cash runway")}</p>
      <p className="runway-v">{rp.mes ? <>{rp.meses} <small>{rp.meses === 1 ? T("mês", "month") : T("meses", "months")}</small></> : "7+"}</p>
      <p className="kpi-n">{rp.mes ? T(`no pior cenário, o caixa acaba em ${mesNome(rp.mes)}`, `in the worst case, cash runs out in ${mesNome(rp.mes)}`) : T("sem saldo negativo no horizonte", "no negative balance in the horizon")}</p>
      <ul className="runway-cen">
        {["Otimista", "Base", "Pessimista"].map((c) => {
          const r = m.runway[c];
          return <li key={c}><span><i style={{ background: CENARIOS_COR[c] }} />{tr(c)}</span><b className={r.mes ? "neg" : ""}>{r.mes ? T(`${r.meses} meses, até ${mesNome(r.mes)}`, `${r.meses} months, to ${mesNome(r.mes)}`) : T("Mais de 7 meses", "7+ months")}</b></li>;
        })}
      </ul>
      <p className="runway-nota">{T("Sem nenhuma entrada, o caixa de hoje paga", "With zero inflows, today's cash covers")} <b>{num(m.cobertura, 1)} {T("mês de despesas", "month of spending")}</b>.</p>
    </div>
  );
}
function Indicadores({ m }) {
  const dd = (v) => `${num(v)} ${T("dias", "days")}`;
  const itens = [
    { t: T("Prazo médio de recebimento", "Days sales outstanding"), v: dd(m.ind.pmr[0]), s: <Seta atual={m.ind.pmr[0]} antes={m.ind.pmr[1]} fmt={dd} />, n: T("da emissão ao recebimento", "from invoice to cash") },
    { t: T("Prazo médio de pagamento", "Days payable outstanding"), v: dd(m.ind.pmp[0]), s: <Seta atual={m.ind.pmp[0]} antes={m.ind.pmp[1]} melhorSobe fmt={dd} />, n: T("da nota ao pagamento", "from bill to payment") },
    { t: T("Ciclo de caixa", "Cash conversion gap"), v: dd(m.ind.ciclo[0]), s: <Seta atual={m.ind.ciclo[0]} antes={m.ind.ciclo[1]} fmt={dd} />, n: T("dias que a empresa financia o cliente", "days the company funds its clients") },
    { t: T("Margem EBITDA", "EBITDA margin"), v: pct(m.ind.margem[0]), s: <Seta atual={m.ind.margem[0]} antes={m.ind.margem[1]} melhorSobe fmt={(v) => `${num(v * 100, 1)} p.p.`} />, n: T("EBITDA sobre a receita líquida", "EBITDA over net revenue") },
    { t: T("Concentração de clientes", "Client concentration"), v: pct(m.top5, 0), s: <span className="seta neutra">{T("top 5", "top 5")}</span>, n: T("da receita de 2026 em 5 clientes", "of 2026 revenue from 5 clients") },
  ];
  return (
    <section className="indicadores">
      <div className="ind-cab"><h2>{T("Indicadores do CFO", "CFO metrics")}</h2><p className="suave">{T("Set a nov/26, com a variação contra jun a ago/26", "Sep to Nov 2026, compared with Jun to Aug 2026")}</p></div>
      <div className="ind-grade">{itens.map((x) => <div key={x.t} className="ind"><p className="ind-t">{x.t}</p><p className="ind-v">{x.v}</p><p className="ind-s">{x.s}</p><p className="ind-n">{x.n}</p></div>)}</div>
    </section>
  );
}
function Visao({ d, m, ir }) {
  const faixas = [[T("A vencer", "Not yet due"), (r) => r.status === "A vencer"], [T("1 a 30 dias", "1 to 30 days"), (r) => r.status !== "A vencer" && r.dias_atraso <= 30],
    [T("31 a 90 dias", "31 to 90 days"), (r) => r.dias_atraso > 30 && r.dias_atraso <= 90], [T("91 a 180 dias", "91 to 180 days"), (r) => r.dias_atraso > 90 && r.dias_atraso <= 180], [T("Mais de 180 dias", "Over 180 days"), (r) => r.dias_atraso > 180]];
  const cores = [C.verde, C.ouroClaro, C.ouro, C.coral, "#A8483A"];
  const aging = faixas.map(([n, f], i) => ({ nome: n, valor: soma(m.abertoR.filter(f), aberto), cor: cores[i], linhas: m.abertoR.filter(f) }));
  const [faixaAberta, setFaixaAberta] = useState(null);
  const mensal = useMemo(() => {
    const mm = {};
    d.cr.filter((r) => r.competencia.startsWith("2026")).forEach((r) => { (mm[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Receita: 0, Despesa: 0 }).Receita += Number(r.valor); });
    d.cp.filter((r) => r.competencia.startsWith("2026")).forEach((r) => { (mm[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Receita: 0, Despesa: 0 }).Despesa += Number(r.valor); });
    return Object.values(mm).sort((a, b) => a.k.localeCompare(b.k)).map((x) => ({ ...x, Margem: x.Receita - x.Despesa }));
  }, [d]);
  const neg = m.runway.Pessimista;
  return (
    <div className="grade-visao">
      <div className="largo"><Resumo d={d} m={m} ir={ir} /></div>
      <section className="heroi">
        <div className="heroi-cab">
          <div><p className="kpi-t">{T("Saldo em caixa em 30/11/2026", "Cash balance on 11/30/2026")}</p><p className="heroi-v"><Contador valor={m.caixa} formato={brl} /></p></div>
          {neg.mes && <button className="alerta-chip" onClick={() => ir("caixa")}><span className="ponto coral" />{T(`No cenário pessimista o caixa fica negativo em ${mesNome(neg.mes)}. Ver projeção`, `In the pessimistic case cash turns negative in ${mesNome(neg.mes)}. See projection`)}</button>}
        </div>
        <GraficoCaixa fluxo={d.fluxo} />
        <Legenda itens={[[T("Realizado", "Actual"), C.ouro], ["Base", C.escuro], [tr("Otimista"), C.verde, 1], [tr("Pessimista"), C.coral, 1], [T("Faixa entre cenários", "Scenario range"), C.ouroClaro, 1]]} />
      </section>
      <div className="pilha">
        <Runway m={m} />
        <Kpi titulo={T("A receber em aberto", "Open receivables")} valor={m.aReceber} nota={T(`${m.abertoR.length} faturas, incluindo vencidas`, `${m.abertoR.length} invoices, including overdue`)} />
        <Kpi titulo={T("Inadimplência acima de 30 dias", "Overdue beyond 30 days")} valor={m.inad} tom="ruim" nota={T(`${pct(m.inad / m.fat26)} do faturado em 2026`, `${pct(m.inad / m.fat26)} of 2026 billing`)} />
      </div>
      <div className="largo"><Indicadores m={m} /></div>
      <Bloco titulo={T("Envelhecimento da carteira", "Receivables aging")} nota={T(`${curto(m.aReceber)} em aberto por faixa de atraso. Toque numa faixa para ver os títulos.`, `${curto(m.aReceber)} open, by days overdue. Tap a band to see the invoices.`)} classe="largo">
        <div className="aging">{aging.map((a) => <div key={a.nome} style={{ flex: Math.max(a.valor, m.aReceber * 0.04), background: a.cor }} title={`${a.nome}: ${brl(a.valor)}`} />)}</div>
        <div className="aging-leg">{aging.map((a) => <button key={a.nome} onClick={() => setFaixaAberta(a)}><span><i style={{ background: a.cor }} />{a.nome}</span><b>{curto(a.valor)}</b><em>{pct(a.valor / m.aReceber, 0)}, {a.linhas.length} {T("títulos", "invoices")}</em></button>)}</div>
        <Gaveta aberta={!!faixaAberta} titulo={faixaAberta ? `${T("Títulos", "Invoices")}: ${faixaAberta.nome.toLowerCase()}` : ""} sub={faixaAberta ? `${faixaAberta.linhas.length} ${T("títulos", "invoices")}, ${brl(faixaAberta.valor)} ${T("em aberto", "open")}` : ""}
          linhas={faixaAberta ? [...faixaAberta.linhas].sort((a, b) => b.dias_atraso - a.dias_atraso || b.valor - a.valor) : []}
          colunas={(() => { const c = COLS_TITULOS(); return [c[0], c[1], c[2], c[3], { t: T("Em aberto", "Open"), n: 1, f: (r) => brl(aberto(r)) }, c[7]]; })()} onFechar={() => setFaixaAberta(null)} />
      </Bloco>
      <Bloco titulo={T("Receita e despesa por mês", "Revenue and spending by month")} nota={T("Por competência, em 2026", "By accrual month, 2026")} classe="largo">
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={mensal} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs><linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.ouro} stopOpacity="1" /><stop offset="1" stopColor={C.ouroClaro} stopOpacity=".7" /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar dataKey="Receita" name={T("Receita", "Revenue")} fill="url(#gRec)" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey="Despesa" name={T("Despesa", "Spending")} fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Line dataKey="Margem" name={T("Margem", "Margin")} stroke={C.verde} strokeWidth={2} dot={{ r: 3, fill: C.verde }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[T("Receita", "Revenue"), C.ouro], [T("Despesa", "Spending"), C.despesa], [T("Margem", "Margin"), C.verde]]} />
      </Bloco>
      <Bloco titulo={T("Maiores clientes", "Top clients")} nota={T(`Os 5 maiores somam ${pct(m.top5, 0)} do faturamento de 2026`, `The top 5 account for ${pct(m.top5, 0)} of 2026 billing`)}>
        <Barras itens={m.topCli.slice(0, 8)} total={m.fat26} />
      </Bloco>
      <Bloco titulo={T("Maiores fornecedores", "Top suppliers")} nota={T("Gastos lançados em 2026", "Spending booked in 2026")}>
        <Barras itens={agrupar(d.cp.filter((r) => r.competencia.startsWith("2026")), "fornecedor", (r) => r.valor).slice(0, 8)} cor={C.escuro} />
      </Bloco>
    </div>
  );
}

/* =========================================================
   Simulador "E se?" + plano de ação
   ========================================================= */
function Controle({ rotulo, valor, min, max, passo = 1, fmt, onChange, ajuda }) {
  return (
    <label className="controle">
      <div className="controle-cab"><span>{rotulo}</span><b>{fmt(valor)}</b></div>
      <input type="range" min={min} max={max} step={passo} value={valor} onChange={(e) => onChange(Number(e.target.value))} style={{ "--p": `${((valor - min) / (max - min)) * 100}%` }} />
      {ajuda && <small>{ajuda}</small>}
    </label>
  );
}
function Simulador({ d, m, inicial, limpaInicial }) {
  const [cen, setCen] = useState(inicial?.cenario || "Pessimista");
  const [p, setP] = useState(() => (inicial?.plano ? planoCompleto(inicial?.cenario || "Pessimista") : NEUTRO(inicial?.cenario || "Pessimista")));
  useEffect(() => { if (inicial) limpaInicial(); }, []); // eslint-disable-line
  const trocaCen = (c) => { setCen(c); setP(NEUTRO(c)); };
  const serie = useMemo(() => simular(d, m, cen, p), [d, m, cen, p]);
  const original = useMemo(() => simular(d, m, cen, NEUTRO(cen)), [d, m, cen]);
  const menor = menorDe(serie), menorOrig = menorDe(original), rw = runwayDe(serie);
  const fim = serie.at(-1).saldo, fimOrig = original.at(-1).saldo;
  const mexeu = JSON.stringify(p) !== JSON.stringify(NEUTRO(cen));
  const mc = mesCritico(original);
  const impacto = (params) => ganho(simular(d, m, cen, params), original, mc);
  const set = (k) => (v) => setP({ ...p, [k]: v });
  return (
    <>
      <div className="sim-topo">
        <div className="seletor" role="tablist" aria-label={T("Cenário de partida", "Starting scenario")}>
          {["Otimista", "Base", "Pessimista"].map((c) => (
            <button key={c} role="tab" aria-selected={c === cen} className={c === cen ? "ativo" : ""} onClick={() => trocaCen(c)}>
              {c === cen ? <IconeAnimado key={c} tipo={c === "Otimista" ? "sobe" : c === "Pessimista" ? "desce" : "estavel"} tam={22} /> : <i style={{ background: CENARIOS_COR[c] }} />}{tr(c)}
            </button>
          ))}
        </div>
        {mexeu && <button className="btn-linha" onClick={() => setP(NEUTRO(cen))}>{T("Voltar ao cenário original", "Reset to original scenario")}</button>}
      </div>
      <div className={"veredito " + (rw.mes ? "ruim" : "bom")} role="status">
        <IconeAnimado key={String(!!rw.mes) + cen} tipo={rw.mes ? "alerta" : "ok"} tam={34} />
        <p>{rw.mes
          ? T(<>Com estas escolhas, o caixa <b>fica negativo em {mesNome(rw.mes)}</b>. O menor saldo é <b>{curto(menor.saldo)}</b>.</>, <>With these choices, cash <b>turns negative in {mesNome(rw.mes)}</b>. The lowest balance is <b>{curto(menor.saldo)}</b>.</>)
          : T(<>Com estas escolhas, o caixa <b>fica positivo até junho de 2027</b>. O menor saldo é <b>{curto(menor.saldo)}</b>, em {mesNome(menor.mes)}.</>, <>With these choices, cash <b>stays positive through June 2027</b>. The lowest balance is <b>{curto(menor.saldo)}</b>, in {mesNome(menor.mes)}.</>)}</p>
      </div>
      <div className="sim-grade">
        <Bloco titulo={T("Ajuste as alavancas", "Adjust the levers")} nota={T("Os valores começam nas premissas do cenário escolhido.", "Values start at the chosen scenario's assumptions.")}>
          <div className="controles">
            <Controle rotulo={T("Recuperar da carteira em cobrança", "Recover from overdue portfolio")} valor={p.rec} min={0} max={100} fmt={(v) => `${v}%`} onChange={set("rec")} ajuda={T(`${curto(m.emCobranca)} em cobrança hoje`, `${curto(m.emCobranca)} in collection today`)} />
            <div className="controle">
              <div className="controle-cab"><span>{T("Renovação de licenças (R$ 640 mil)", "License renewal (R$ 640K)")}</span><b>{p.parcelas === 1 ? T("à vista", "upfront") : `${p.parcelas}x`}</b></div>
              <div className="segmentos">{[1, 3, 6].map((n) => <button key={n} className={p.parcelas === n ? "ativo" : ""} onClick={() => set("parcelas")(n)}>{n === 1 ? T("À vista", "Upfront") : `${n}x`}</button>)}</div>
            </div>
            <Controle rotulo={T("Cortar despesas a partir de jan/27", "Cut spending from Jan 2027")} valor={p.corte} min={0} max={15} fmt={(v) => `${v}%`} onChange={set("corte")} />
            <Controle rotulo={T("Variação da receita a partir de jan/27", "Revenue change from Jan 2027")} valor={p.receita} min={-20} max={20} fmt={(v) => `${v > 0 ? "+" : ""}${v}%`} onChange={set("receita")} />
            <Controle rotulo={T("Encurtar prazo de recebimento", "Shorten collection terms")} valor={p.prazo} min={0} max={20} fmt={(v) => `${v} ${T("dias", "days")}`} onChange={set("prazo")} ajuda={T(`cada dia antecipa cerca de ${curto(m.receitaMensal / 30)}`, `each day brings in about ${curto(m.receitaMensal / 30)}`)} />
          </div>
        </Bloco>
        <Bloco titulo={T("Saldo de caixa simulado", "Simulated cash balance")} nota={T("Linha tracejada: cenário original. Área dourada: com as suas escolhas.", "Dashed line: original scenario. Gold area: with your choices.")}>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={serie} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <defs><linearGradient id="gSim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.ouro} stopOpacity=".35" /><stop offset="1" stopColor={C.ouro} stopOpacity="0" /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke={C.linha} />
              <XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
              <Tooltip content={<Dica />} />
              <ReferenceLine y={0} stroke={C.coral} strokeDasharray="3 5" />
              <Line dataKey="original" name={T("Cenário original", "Original scenario")} stroke={C.cinza} strokeDasharray="5 5" strokeWidth={1.8} dot={false} isAnimationActive={false} />
              <Area dataKey="saldo" name={T("Simulado", "Simulated")} stroke={C.ouro} strokeWidth={3} fill="url(#gSim)" dot={{ r: 3, fill: C.ouro }} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
          <div className="sim-numeros">
            <div><span>{T("Menor saldo", "Lowest balance")}</span><b className={menor.saldo < 0 ? "neg" : ""}>{curto(menor.saldo)}</b><em>{T("antes", "was")} {curto(menorOrig.saldo)}</em></div>
            <div><span>{T("Saldo em jun/27", "Balance Jun 2027")}</span><b className={fim < 0 ? "neg" : ""}>{curto(fim)}</b><em>{T("antes", "was")} {curto(fimOrig)}</em></div>
            <div><span>Runway</span><b className={rw.mes ? "neg" : ""}>{rw.mes ? `${rw.meses} ${T("meses", "months")}` : T("7+ meses", "7+ months")}</b><em>{rw.mes ? T(`até ${mesNome(rw.mes)}`, `to ${mesNome(rw.mes)}`) : T("sem saldo negativo", "never negative")}</em></div>
          </div>
        </Bloco>
      </div>
      <Bloco titulo={T("Plano de ação recomendado", "Recommended action plan")} nota={T(`Efeito de cada ação no caixa de ${mesNome(mc)}, o mês mais crítico do cenário ${tr(cen).toLowerCase()}`, `Effect of each action on cash in ${mesNome(mc)}, the most critical month of the ${tr(cen).toLowerCase()} scenario`)}
        acao={<button className="btn-ouro pequeno" onClick={() => setP(planoCompleto(cen))}>{T("Aplicar o plano completo", "Apply the full plan")}</button>}>
        <div className="acoes">
          {ACOES.map((a, i) => (
            <div className="acao" key={a.id}>
              <span className="acao-n">{i + 1}</span>
              <div className="acao-txt"><h3>{a.titulo()}</h3><p>{a.texto()}</p></div>
              <div className="acao-imp"><b>{comSinal(impacto(paramsDaAcao(cen, a)))}</b><span>{T(`no caixa de ${mesNome(mc)}`, `on ${mesNome(mc)} cash`)}</span>
                <button className="btn-linha" onClick={() => setP({ ...p, ...a.p, ...(a.deltaRec ? { rec: REC_PADRAO[cen] + a.deltaRec } : {}) })}>{T("Aplicar", "Apply")}</button></div>
            </div>
          ))}
        </div>
        <p className="nota">{T(`Juntas, as quatro ações somam ${comSinal(impacto(planoCompleto(cen)))} ao caixa de ${mesNome(mc)}.`, `Together, the four actions add ${comSinal(impacto(planoCompleto(cen)))} to ${mesNome(mc)} cash.`)}</p>
      </Bloco>
    </>
  );
}

/* =========================================================
   Contas a receber
   ========================================================= */
function Receber({ d }) {
  const [f, setF] = useState({ status: "", cliente: "", segmento: "" });
  const per = usePeriodo(d.cr, "data_vencimento");
  const linhas = useMemo(() => d.cr.filter((r) => per.filtra(r) && (!f.status || r.status === f.status) && (!f.cliente || r.cliente === f.cliente) && (!f.segmento || r.segmento === f.segmento))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f, per.p]); // eslint-disable-line
  const mensal = useMemo(() => {
    const mm = {};
    linhas.forEach((r) => { const x = (mm[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Faturado: 0, Recebido: 0 }); x.Faturado += Number(r.valor); x.Recebido += Number(r.valor_recebido); });
    return Object.values(mm).sort((a, b) => a.k.localeCompare(b.k)).map((x) => ({ ...x, taxa: x.Faturado ? x.Recebido / x.Faturado : 0 }));
  }, [linhas]);
  const fat = soma(linhas, (r) => r.valor), rec = soma(linhas, (r) => r.valor_recebido);
  const pontuais = linhas.filter((r) => r.status === "Recebido").length, pagas = linhas.filter((r) => r.data_recebimento).length;
  return (
    <>
      <Periodo {...per} rotuloBase={T("faturas", "invoices")} />
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cr, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo={T("Segmento", "Industry")} valor={f.segmento} opcoes={opc(d.cr, (r) => r.segmento)} onChange={(v) => setF({ ...f, segmento: v })} />
        <Filtro rotulo={T("Cliente", "Client")} valor={f.cliente} opcoes={opc(d.cr, (r) => r.cliente)} onChange={(v) => setF({ ...f, cliente: v })} />
        <ChipFiltro status={f.status} qtd={linhas.length} total={fat} rotulo={T("faturas", "invoices")} />
      </div>
      <div className="kpis">
        <Kpi titulo={T("Faturado", "Billed")} valor={fat} nota={`${linhas.length} ${T("faturas", "invoices")}`} />
        <Kpi titulo={T("Recebido", "Collected")} valor={rec} tom="bom" nota={T(`${pct(fat ? rec / fat : 0)} do faturado`, `${pct(fat ? rec / fat : 0)} of billing`)} />
        <Kpi titulo={T("A vencer", "Not yet due")} valor={soma(linhas.filter((r) => r.status === "A vencer"), aberto)} />
        <Kpi titulo={T("Pagas em dia", "Paid on time")} valor={pagas ? pontuais / pagas : 0} formato={(v) => pct(v, 0)} nota={T("Das faturas já recebidas", "Of invoices already collected")} />
      </div>
      <Bloco titulo={T("Faturado e recebido por competência", "Billed and collected by accrual month")} nota={T("A linha mostra a taxa de recebimento de cada mês", "The line shows each month's collection rate")}>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={mensal} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis yAxisId="v" {...eixo} tickFormatter={curto} width={78} />
            <YAxis yAxisId="t" orientation="right" {...eixo} domain={[0, 1]} tickFormatter={(v) => pct(v, 0)} width={44} />
            <Tooltip content={<Dica fmt={(v) => (v <= 1 ? pct(v) : brl(v))} />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar yAxisId="v" dataKey="Faturado" name={T("Faturado", "Billed")} fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Bar yAxisId="v" dataKey="Recebido" name={T("Recebido", "Collected")} fill={C.ouro} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Line yAxisId="t" dataKey="taxa" name={T("Taxa de recebimento", "Collection rate")} stroke={C.verde} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[T("Faturado", "Billed"), C.despesa], [T("Recebido", "Collected"), C.ouro], [T("Taxa de recebimento", "Collection rate"), C.verde]]} />
      </Bloco>
      <Bloco>
        <Tabela linhas={linhas} colunas={[
          { t: "NF", f: (r) => r.nf }, { t: T("Cliente", "Client"), f: (r) => r.cliente }, { t: T("Serviço", "Service"), f: (r) => tr(r.servico) },
          { t: T("Competência", "Accrual"), f: (r) => mesNome(r.competencia) }, { t: T("Vencimento", "Due date"), f: (r) => data(r.data_vencimento) },
          { t: T("Valor", "Amount"), n: 1, f: (r) => brl(r.valor) }, { t: T("Recebido", "Collected"), n: 1, f: (r) => brl(r.valor_recebido) },
          { t: T("Atraso", "Days late"), n: 1, f: (r) => (r.dias_atraso ? `${r.dias_atraso} ${T("dias", "days")}` : "—") }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Bloco>
    </>
  );
}

/* =========================================================
   Contas a pagar
   ========================================================= */
const CORES_CAT = ["#1C1B19", "#B08A4A", "#D9BC86", "#3A3733", "#C9B48E", "#8A8378", "#E8DCC4", "#5C574F", "#A08254", "#BDB5A8", "#2B2926", "#EFE6D4", "#6F685E"];
const ESCUROS = new Set([0, 1, 3, 5, 7, 8, 10, 12]);
function Celula(props) {
  const { x, y, width, height, index, name, value } = props;
  if (width < 2 || height < 2) return null;
  const cor = ESCUROS.has(index % 13) ? "#FFFFFF" : "#1C1B19";
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={10} fill={CORES_CAT[index % CORES_CAT.length]} stroke="#FFFFFF" strokeWidth={3} />
      {width > 90 && height > 44 && <><text x={x + 12} y={y + 22} fill={cor} fontSize={13} fontWeight={600}>{tr(name)}</text>
        <text x={x + 12} y={y + 40} fill={cor} fontSize={12} opacity={0.75}>{curto(value)}</text></>}
    </g>
  );
}
function Pagar({ d }) {
  const [f, setF] = useState({ status: "", categoria: "", centro: "" });
  const per = usePeriodo(d.cp, "data_vencimento");
  const linhas = useMemo(() => d.cp.filter((r) => per.filtra(r) && (!f.status || r.status === f.status) && (!f.categoria || r.categoria === f.categoria) && (!f.centro || r.centro_custo === f.centro))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f, per.p]); // eslint-disable-line
  const cats = agrupar(linhas, "categoria", (r) => r.valor).map((c) => ({ name: c.nome, size: c.valor }));
  const proximos = d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status)).sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
  return (
    <>
      <Periodo {...per} rotuloBase={T("contas", "bills")} />
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cp, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo={T("Categoria", "Category")} valor={f.categoria} opcoes={opc(d.cp, (r) => r.categoria)} onChange={(v) => setF({ ...f, categoria: v })} />
        <Filtro rotulo={T("Centro de custo", "Cost center")} valor={f.centro} opcoes={opc(d.cp, (r) => r.centro_custo)} onChange={(v) => setF({ ...f, centro: v })} />
        <ChipFiltro status={f.status} qtd={linhas.length} total={soma(linhas, (r) => r.valor)} rotulo={T("lançamentos", "bills")} />
      </div>
      <div className="kpis">
        <Kpi titulo={T("Total lançado", "Total booked")} valor={soma(linhas, (r) => r.valor)} nota={`${linhas.length} ${T("lançamentos", "bills")}`} />
        <Kpi titulo={T("Pago", "Paid")} valor={soma(linhas, (r) => r.valor_pago)} tom="bom" />
        <Kpi titulo={T("A vencer", "Not yet due")} valor={soma(linhas.filter((r) => r.status === "A vencer"), (r) => r.valor)} />
        <Kpi titulo={T("Vencido", "Overdue")} valor={soma(linhas.filter((r) => r.status === "Vencido"), (r) => r.valor)} tom="ruim" />
      </div>
      <div className="duas">
        <Bloco titulo={T("Para onde vai o dinheiro", "Where the money goes")} nota={T("Cada bloco é proporcional ao gasto da categoria", "Each block is sized by category spending")}>
          <ResponsiveContainer width="100%" height={340}>
            <Treemap data={cats} dataKey="size" nameKey="name" content={<Celula />} isAnimationActive={false}><Tooltip content={<Dica />} /></Treemap>
          </ResponsiveContainer>
        </Bloco>
        <Bloco titulo={T("Próximos vencimentos", "Upcoming payments")} nota={T(`${proximos.length} pagamentos, ${curto(soma(proximos, (r) => r.valor))} no total`, `${proximos.length} payments, ${curto(soma(proximos, (r) => r.valor))} in total`)}>
          <ul className="agenda">
            {proximos.slice(0, 7).map((r) => {
              const [, mm, dia] = r.data_vencimento.split("-");
              return (
                <li key={r.id} className={r.status === "Vencido" ? "atrasado" : ""}>
                  <div className="dia"><b>{dia}</b><span>{MESES()[+mm - 1]}</span></div>
                  <div className="quem"><p>{r.fornecedor}</p><span>{tr(r.categoria)}</span></div>
                  <b className="quanto">{curto(r.valor)}</b>
                </li>
              );
            })}
          </ul>
        </Bloco>
      </div>
      <FixasParcelas d={d} />
      <Bloco>
        <Tabela linhas={linhas} colunas={[
          { t: "PO", f: (r) => r.po }, { t: "NF", f: (r) => r.nf }, { t: T("Fornecedor", "Supplier"), f: (r) => r.fornecedor }, { t: T("Tipo", "Type"), f: (r) => tr(r.tipo_despesa || "—") }, { t: T("Categoria", "Category"), f: (r) => tr(r.categoria) },
          { t: T("Centro de custo", "Cost center"), f: (r) => tr(r.centro_custo) }, { t: T("Vencimento", "Due date"), f: (r) => data(r.data_vencimento) },
          { t: T("Valor", "Amount"), n: 1, f: (r) => brl(r.valor) }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Bloco>
    </>
  );
}

/* =========================================================
   Inadimplência + fila de cobrança
   ========================================================= */
const ETAPAS = ["Cobrança amigável", "Acordo firmado", "Protesto", "Jurídico", "Baixa como perda"];
function Inad({ d }) {
  const abertos = d.rec.filter((r) => !["Recuperado", "Perda"].includes(r.status));
  const emAberto = soma(abertos, (r) => r.valor_original - r.valor_recuperado);
  const recuperado = soma(d.rec, (r) => r.valor_recuperado), original = soma(d.rec, (r) => r.valor_original);
  const perdas = soma(d.rec.filter((r) => r.status === "Perda"), (r) => r.valor_original);
  const taxa = original ? recuperado / original : 0;
  const etapas = ETAPAS.map((e) => { const g = d.rec.filter((r) => r.etapa === e); return { nome: e, qtd: g.length, original: soma(g, (r) => r.valor_original), recuperado: soma(g, (r) => r.valor_recuperado) }; });
  const maxE = Math.max(...etapas.map((e) => e.original), 1);
  const fila = useMemo(() => filaCobranca(d), [d]);
  const esperado = soma(fila, (x) => x.esperado);
  const [sel, setSel] = useState(null);
  const titulos = (lista) => lista.map((r) => { const fx = d.crPorId[r.conta_receber_id] || {}; return { ...fx, id: r.id, cliente: r.cliente, valor: r.valor_original, recuperado: r.valor_recuperado, etapa: r.etapa, status: r.status }; })
    .sort((a, b) => (b.dias_atraso || 0) - (a.dias_atraso || 0));
  const abrir = (tipo, nome) => {
    const lista = tipo === "etapa" ? d.rec.filter((r) => r.etapa === nome) : d.rec.filter((r) => r.cliente === nome && !["Recuperado", "Perda"].includes(r.status));
    const vencidasCr = tipo === "cliente" ? d.cr.filter((r) => r.cliente === nome && ["Vencido", "Em cobrança"].includes(r.status)) : [];
    const linhas = tipo === "cliente" ? vencidasCr.map((r) => ({ ...r, recuperado: r.valor_recebido, etapa: d.rec.find((x) => x.conta_receber_id === r.id)?.etapa })) : titulos(lista);
    setSel({ titulo: tipo === "etapa" ? `${T("Etapa", "Stage")}: ${tr(nome)}` : nome, linhas,
      sub: tipo === "etapa" ? T(`${lista.length} títulos, ${brl(soma(lista, (r) => r.valor_original))} em cobrança, ${brl(soma(lista, (r) => r.valor_recuperado))} recuperado`, `${lista.length} invoices, ${brl(soma(lista, (r) => r.valor_original))} in collection, ${brl(soma(lista, (r) => r.valor_recuperado))} recovered`)
        : T(`${vencidasCr.length} títulos vencidos, ${brl(soma(vencidasCr, aberto))} em aberto`, `${vencidasCr.length} overdue invoices, ${brl(soma(vencidasCr, aberto))} open`) });
  };
  return (
    <>
      <div className="kpis">
        <Kpi titulo={T("Em cobrança agora", "In collection now")} valor={emAberto} tom="ruim" nota={T(`${abertos.length} faturas em aberto`, `${abertos.length} open invoices`)} />
        <Kpi titulo={T("Já recuperado", "Recovered so far")} valor={recuperado} tom="bom" />
        <Kpi titulo={T("Recuperação esperada", "Expected recovery")} valor={esperado} nota={T("pela fila de cobrança abaixo", "from the collection queue below")} />
        <Kpi titulo={T("Baixado como perda", "Written off")} valor={perdas} />
      </div>
      <Bloco titulo={T("Quem cobrar primeiro", "Who to chase first")} nota={T("Clientes ordenados pelo valor que deve voltar ao caixa: saldo vencido vezes a chance de pagamento da nota de risco.", "Clients ranked by cash likely to come back: overdue balance times the payment odds of their risk grade.")}
        acao={<div className="notas-leg">{["A", "B", "C", "D"].map((n) => <span key={n}><i className={"grau g" + n}>{n}</i>{pct(PROB[n], 0)}</span>)}</div>}>
        <div className="tabela">
          <table className="fila">
            <thead><tr><th>{T("Cliente", "Client")}</th><th>{T("Nota", "Grade")}</th><th className="num">{T("Vencido", "Overdue")}</th><th className="num">{T("Maior atraso", "Max days late")}</th><th className="num">{T("Deve voltar", "Expected back")}</th><th>{T("Próximo passo", "Next step")}</th></tr></thead>
            <tbody>{fila.slice(0, 8).map((x) => (
              <tr key={x.id} onClick={() => abrir("cliente", x.cliente)} tabIndex={0} onKeyDown={(k) => k.key === "Enter" && abrir("cliente", x.cliente)}>
                <td>{x.cliente}<small>{x.titulos} {T("títulos", "invoices")}</small></td><td><i className={"grau g" + x.nota}>{x.nota}</i></td>
                <td className="num">{curto(x.emAberto)}</td><td className="num">{x.maior} {T("dias", "days")}</td><td className="num"><b>{curto(x.esperado)}</b></td><td><span className={"passo p" + x.nota}>{x.acao}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Bloco>
      <div className="duas">
        <Bloco titulo={T("Taxa de recuperação", "Recovery rate")} nota={T("Quanto do valor que entrou em cobrança já voltou para o caixa", "How much of the amount sent to collection has come back")}>
          <div className="medidor">
            <ResponsiveContainer width="100%" height={260}>
              <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ v: taxa * 100 }]} startAngle={210} endAngle={-30}>
                <defs><linearGradient id="gMed" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={C.ouro} /><stop offset="1" stopColor={C.ouroClaro} /></linearGradient></defs>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="v" cornerRadius={20} fill="url(#gMed)" background={{ fill: C.linha }} isAnimationActive={false} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="medidor-v"><b><Contador valor={taxa} formato={(v) => pct(v, 0)} /></b><span>{curto(recuperado)} {T("de", "of")} {curto(original)}</span></div>
          </div>
        </Bloco>
        <Bloco titulo={T("Funil de cobrança", "Collection funnel")} nota={T("Valor que passou por cada etapa e quanto foi recuperado nela", "Amount that went through each stage and how much was recovered")}>
          <ul className="funil">
            {etapas.map((e) => (
              <li key={e.nome} role="button" tabIndex={0} onClick={() => abrir("etapa", e.nome)} onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && abrir("etapa", e.nome)}>
                <div className="funil-l"><span>{tr(e.nome)}</span><em>{e.qtd} {T("faturas", "invoices")}</em></div>
                <div className="funil-trilho"><div className="funil-total" style={{ width: `${(e.original / maxE) * 100}%` }}><div className="funil-rec" style={{ width: `${e.original ? (e.recuperado / e.original) * 100 : 0}%` }} /></div></div>
                <div className="funil-v"><b>{curto(e.original)}</b><span>{e.original ? pct(e.recuperado / e.original, 0) : "0%"} {T("recuperado", "recovered")}</span></div>
              </li>
            ))}
          </ul>
          <Legenda itens={[[T("Recuperado", "Recovered"), C.verde], [T("Valor em cobrança", "Amount in collection"), C.despesa]]} />
          <p className="dica-clique">{T("Toque numa etapa ou num cliente para ver os títulos.", "Tap a stage or a client to see the invoices.")}</p>
        </Bloco>
      </div>
      <Gaveta aberta={!!sel} titulo={sel?.titulo} sub={sel?.sub} linhas={sel?.linhas || []} colunas={COLS_TITULOS()} onFechar={() => setSel(null)} />
    </>
  );
}

/* =========================================================
   Fluxo de caixa
   ========================================================= */
function Caixa({ d }) {
  const [cen, setCen] = useState("Base");
  const prev = d.fluxo.filter((f) => f.cenario === cen).sort((a, b) => a.mes.localeCompare(b.mes));
  const negativo = d.fluxo.filter((f) => f.tipo === "Previsto" && f.saldo_final < 0).sort((a, b) => a.mes.localeCompare(b.mes))[0];
  const ini = prev[0]?.saldo_inicial ?? 0, fim = prev.at(-1)?.saldo_final ?? 0, menor = prev.reduce((a, x) => (x.saldo_final < a.saldo_final ? x : a), prev[0] || {});
  const barras = prev.map((x) => ({ nome: mesNome(x.mes), Entradas: Number(x.entradas), Saídas: -Number(x.saidas), Saldo: Number(x.saldo_final) }));
  return (
    <>
      {negativo && (
        <div className="faixa-alerta" role="status"><span className="ponto coral" />
          <p>{T(<>No cenário <b>pessimista</b> o caixa fica negativo a partir de <b>{mesNome(negativo.mes)}</b>. Pesam a renovação de licenças de R$ 640 mil em 15/01/2027, as parcelas do empréstimo e a perda de contratos que vencem sem renovação automática.</>,
            <>In the <b>pessimistic</b> case cash turns negative from <b>{mesNome(negativo.mes)}</b>. The drivers are the R$ 640K license renewal on 01/15/2027, loan installments and losing contracts that expire without auto-renewal.</>)}</p>
        </div>
      )}
      <Bloco titulo={T("Saldo realizado e projeção", "Actual balance and projection")} nota={T("Escolha um cenário para destacá-lo. A área clara mostra a distância entre o melhor e o pior.", "Pick a scenario to highlight it. The light area shows the gap between best and worst.")}>
        <div className="seletor" role="tablist" aria-label={T("Cenário", "Scenario")}>
          {["Otimista", "Base", "Pessimista"].map((c) => (
            <button key={c} role="tab" aria-selected={c === cen} className={c === cen ? "ativo" : ""} onClick={() => setCen(c)}>
              {c === cen ? <IconeAnimado key={c} tipo={c === "Otimista" ? "sobe" : c === "Pessimista" ? "desce" : "estavel"} tam={22} /> : <i style={{ background: CENARIOS_COR[c] }} />}{tr(c)}
            </button>
          ))}
        </div>
        <GraficoCaixa fluxo={d.fluxo} altura={380} destaque={cen} />
        <Legenda itens={[[T("Realizado", "Actual"), C.ouro], ["Base", C.escuro], [tr("Otimista"), C.verde, 1], [tr("Pessimista"), C.coral, 1]]} />
      </Bloco>
      <div className="kpis">
        <Kpi titulo={T("Saldo inicial em dez/26", "Opening balance Dec 2026")} valor={ini} />
        <Kpi titulo={T("Saldo final em jun/27", "Closing balance Jun 2027")} valor={fim} tom={fim < 0 ? "ruim" : fim > ini ? "bom" : ""} nota={`${fim >= ini ? "+" : "−"}${curto(Math.abs(fim - ini))} ${T("no período", "over the period")}`} />
        <Kpi titulo={T("Menor saldo do período", "Lowest balance")} valor={menor?.saldo_final ?? 0} tom={(menor?.saldo_final ?? 0) < 0 ? "ruim" : ""} nota={menor?.mes ? `${T("em", "in")} ${mesNome(menor.mes)}` : ""} />
      </div>
      <Bloco titulo={T(`Entradas e saídas mês a mês, cenário ${tr(cen).toLowerCase()}`, `Monthly inflows and outflows, ${tr(cen).toLowerCase()} scenario`)} nota={T("Barras acima da linha são entradas, abaixo são saídas", "Bars above the line are inflows, below are outflows")}>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={barras} stackOffset="sign" margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica fmt={(v) => brl(Math.abs(v))} />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <ReferenceLine y={0} stroke={C.cinza} />
            <Bar dataKey="Entradas" name={T("Entradas", "Inflows")} stackId="s" fill={C.ouro} radius={[6, 6, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            <Bar dataKey="Saídas" name={T("Saídas", "Outflows")} stackId="s" fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            <Line dataKey="Saldo" name={T("Saldo final", "Closing balance")} stroke={CENARIOS_COR[cen]} strokeWidth={2.5} dot={{ r: 3, fill: CENARIOS_COR[cen] }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[T("Entradas", "Inflows"), C.ouro], [T("Saídas", "Outflows"), C.despesa], [T("Saldo final", "Closing balance"), CENARIOS_COR[cen]]]} />
      </Bloco>
      <Bloco>
        <Tabela linhas={prev} colunas={[
          { t: T("Mês", "Month"), f: (r) => mesNome(r.mes) }, { t: T("Saldo inicial", "Opening"), n: 1, f: (r) => brl(r.saldo_inicial) }, { t: T("Entradas", "Inflows"), n: 1, f: (r) => brl(r.entradas) },
          { t: T("Saídas", "Outflows"), n: 1, f: (r) => brl(r.saidas) }, { t: T("Saldo final", "Closing"), n: 1, f: (r) => <b className={r.saldo_final < 0 ? "neg" : ""}>{brl(r.saldo_final)}</b> },
        ]} />
        <p className="nota">{T("Premissas: a receita vem dos contratos ativos. Contratos com renovação automática continuam; os demais renovam em 90% (otimista), 70% (base) ou 30% (pessimista). O otimista tem receita 5% maior, recupera 50% da cobrança e custos 2% menores. O pessimista tem receita 15% menor, recupera 10% e custos 6% maiores.",
          "Assumptions: revenue comes from active contracts. Auto-renewing contracts continue; the rest renew at 90% (optimistic), 70% (base) or 30% (pessimistic). Optimistic has 5% more revenue, 50% recovery and 2% lower costs. Pessimistic has 15% less revenue, 10% recovery and 6% higher costs.")}</p>
      </Bloco>
    </>
  );
}



/* =========================================================
   Contabilidade: DRE (mesma regra da base) e contratos
   ========================================================= */
const ISS = 0.05, PISCOFINS = 0.0925;
const FORA_DRE = new Set(["Impostos sobre faturamento", "IRPJ e CSLL", "Empréstimos", "Investimentos (hardware)"]);
const CENTROS_DESP = ["Comercial", "Marketing", "Administrativo", "TI Interna"];
function dreCalc(d, meses) {
  const set = new Set(meses);
  const porMes = meses.map((mm) => {
    const rbL = {}; d.cr.filter((r) => r.competencia === mm).forEach((r) => { rbL[r.servico] = (rbL[r.servico] || 0) + Number(r.valor); });
    const rb = Object.values(rbL).reduce((a, b) => a + b, 0);
    const ded = rb * (ISS + PISCOFINS), rl = rb - ded;
    const cps = d.cp.filter((p) => p.competencia === mm && !FORA_DRE.has(p.categoria));
    const custo = soma(cps.filter((p) => p.centro_custo === "Operações"), (p) => p.valor);
    const despC = {}; cps.filter((p) => CENTROS_DESP.includes(p.centro_custo)).forEach((p) => { despC[p.centro_custo] = (despC[p.centro_custo] || 0) + Number(p.valor); });
    const desp = Object.values(despC).reduce((a, b) => a + b, 0);
    const lc = d.lanc.filter((l) => l.competencia === mm);
    const dep = soma(lc.filter((l) => l.grupo === "Depreciação e amortização"), (l) => l.valor);
    const fin = soma(cps.filter((p) => p.categoria === "Despesas financeiras"), (p) => p.valor) + soma(lc.filter((l) => l.grupo === "Resultado financeiro"), (l) => l.valor);
    const ebitda = rl - custo - desp, ebit = ebitda - dep, lair = ebit - fin;
    const ir = lair > 0 ? 0.15 * lair + 0.1 * Math.max(0, lair - 20000) + 0.09 * lair : 0;
    return { mes: mm, rbL, rb, iss: rb * ISS, pis: rb * PISCOFINS, ded, rl, custo, lucroBruto: rl - custo, despC, desp, ebitda, dep, ebit, fin, lair, ir, ll: lair - ir };
  });
  const tot = porMes.reduce((a, x) => {
    ["rb", "iss", "pis", "ded", "rl", "custo", "lucroBruto", "desp", "ebitda", "dep", "ebit", "fin", "lair", "ir", "ll"].forEach((k) => (a[k] = (a[k] || 0) + x[k]));
    Object.entries(x.rbL).forEach(([k, v]) => (a.rbL[k] = (a.rbL[k] || 0) + v));
    Object.entries(x.despC).forEach(([k, v]) => (a.despC[k] = (a.despC[k] || 0) + v));
    return a;
  }, { rbL: {}, despC: {} });
  const custoL = {}; d.cp.filter((p) => set.has(p.competencia) && p.centro_custo === "Operações" && !FORA_DRE.has(p.categoria)).forEach((p) => { custoL[p.servico || "Outros"] = (custoL[p.servico || "Outros"] || 0) + Number(p.valor); });
  tot.custoL = custoL;
  return { porMes, tot };
}
const MESES_2026 = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];

/* caixa realizado calculado a partir de recebimentos, pagamentos e movimentações; projeção encadeada a partir dele */
function montarFluxo(cr, cp, movs, projecao) {
  const ini = movs.find((x) => x.tipo === "Saldo inicial");
  if (!ini) return projecao;
  const ent = {}, sai = {};
  cr.forEach((r) => { if (r.data_recebimento && Number(r.valor_recebido)) ent[r.data_recebimento.slice(0, 7)] = (ent[r.data_recebimento.slice(0, 7)] || 0) + Number(r.valor_recebido); });
  movs.filter((x) => x.tipo !== "Saldo inicial").forEach((x) => { const k = x.data.slice(0, 7), v = Number(x.valor); if (x.tipo === "Saída" || v < 0) sai[k] = (sai[k] || 0) + Math.abs(v); else ent[k] = (ent[k] || 0) + v; });
  cp.forEach((p) => { if (p.data_pagamento && Number(p.valor_pago)) sai[p.data_pagamento.slice(0, 7)] = (sai[p.data_pagamento.slice(0, 7)] || 0) + Number(p.valor_pago); });
  const out = []; let saldo = Number(ini.valor), mm = ini.data.slice(0, 7);
  while (mm < "2026-12") {
    const e = ent[mm] || 0, s = sai[mm] || 0;
    out.push({ mes: mm, tipo: "Realizado", cenario: "Realizado", saldo_inicial: saldo, entradas: e, saidas: s, saldo_final: saldo + e - s });
    saldo += e - s;
    const [a, b] = mm.split("-").map(Number); mm = b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, "0")}`;
  }
  const prev = [];
  ["Otimista", "Base", "Pessimista"].forEach((c) => {
    let s0 = saldo;
    projecao.filter((f) => f.cenario === c).sort((a, b) => a.mes.localeCompare(b.mes)).forEach((f) => {
      const e = Number(f.entradas), s = Number(f.saidas);
      prev.push({ ...f, saldo_inicial: s0, saldo_final: s0 + e - s }); s0 += e - s;
    });
  });
  return [...out, ...prev];
}

function resumoContratos(d) {
  const ativos = d.ct.filter((c) => c.status === "Ativo");
  const mrr = soma(ativos, (c) => c.valor_mensal);
  const mesesRest = (c) => { const [a, b] = c.fim.slice(0, 7).split("-").map(Number); return Math.max(0, (a - 2026) * 12 + b - 12 + 1); };
  const backlog = soma(ativos, (c) => c.valor_mensal * mesesRest(c));
  const perdidos = d.ct.filter((c) => c.status !== "Ativo" && c.data_encerramento && c.data_encerramento >= "2025-12-01" && c.data_encerramento <= "2026-11-30");
  const mrrPerdido = soma(perdidos, (c) => c.valor_mensal);
  const churn = mrrPerdido / (mrr + mrrPerdido || 1);
  const venc90 = ativos.filter((c) => c.fim.slice(0, 7) >= "2026-12" && c.fim.slice(0, 7) <= "2027-02");
  const emRisco = venc90.filter((c) => !c.renovacao_automatica);
  const prazoMedio = mrr ? soma(ativos, (c) => c.valor_mensal * mesesRest(c)) / mrr : 0;
  return { ativos, mrr, backlog, perdidos, mrrPerdido, churn, venc90, emRisco, mrrRisco: soma(emRisco, (c) => c.valor_mensal), prazoMedio, mesesRest };
}

/* =========================================================
   Aba Contratos (churn e receita garantida)
   ========================================================= */
function Contratos({ d }) {
  const r = useMemo(() => resumoContratos(d), [d]);
  const meses = useMemo(() => { const o = []; let a = 2026, b = 12; while (a < 2029) { o.push(`${a}-${String(b).padStart(2, "0")}`); if (++b > 12) { b = 1; a++; } } return o; }, []);
  const escada = meses.map((mm) => ({
    nome: mesNome(mm),
    [T("Contratado", "Contracted")]: soma(r.ativos.filter((c) => c.fim.slice(0, 7) >= mm), (c) => c.valor_mensal),
    [T("Renovação automática", "Auto-renewal")]: soma(r.ativos.filter((c) => c.fim.slice(0, 7) < mm && c.renovacao_automatica), (c) => c.valor_mensal),
  }));
  const proximos = [...r.ativos].filter((c) => c.fim.slice(0, 7) <= "2027-06").sort((a, b) => a.fim.localeCompare(b.fim));
  const porLinha = agrupar(r.ativos, "servico", (c) => c.valor_mensal);
  const motivos = agrupar(r.perdidos, "motivo_encerramento", (c) => c.valor_mensal);
  const kC = T("Contratado", "Contracted"), kA = T("Renovação automática", "Auto-renewal");
  return (
    <>
      <div className="kpis">
        <Kpi titulo={T("Receita recorrente mensal (MRR)", "Monthly recurring revenue (MRR)")} valor={r.mrr} nota={T(`${r.ativos.length} contratos ativos`, `${r.ativos.length} active contracts`)} />
        <Kpi titulo={T("Receita já contratada", "Contracted backlog")} valor={r.backlog} nota={T(`prazo médio restante de ${num(r.prazoMedio, 1)} meses`, `${num(r.prazoMedio, 1)} months average remaining term`)} />
        <Kpi titulo={T("Churn de receita em 12 meses", "12-month revenue churn")} valor={r.churn} formato={(v) => pct(v, 1)} tom="ruim" nota={T(`${curto(r.mrrPerdido)} por mês perdidos em ${r.perdidos.length} contratos`, `${curto(r.mrrPerdido)}/month lost across ${r.perdidos.length} contracts`)} />
        <Kpi titulo={T("Em risco nos próximos 90 dias", "At risk in the next 90 days")} valor={r.mrrRisco} tom={r.mrrRisco ? "ruim" : ""} nota={T(`${r.emRisco.length} de ${r.venc90.length} contratos vencendo sem renovação automática`, `${r.emRisco.length} of ${r.venc90.length} expiring contracts lack auto-renewal`)} />
      </div>
      <Bloco titulo={T("Até quando posso contar com a receita", "How long revenue is locked in")} nota={T("Receita mensal garantida por contrato em cada mês. A parte clara depende só da renovação automática.", "Monthly revenue guaranteed by contract in each month. The light part relies on auto-renewal only.")}>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={escada} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} interval={2} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <ReferenceLine y={r.mrr} stroke={C.cinza} strokeDasharray="4 4" label={{ value: T("MRR hoje", "MRR today"), position: "insideTopRight", fill: C.cinza, fontSize: 11 }} />
            <Bar dataKey={kC} stackId="a" fill={C.escuro} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey={kA} stackId="a" fill={C.ouroClaro} radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[kC, C.escuro], [kA, C.ouroClaro], [T("MRR de hoje", "Today's MRR"), C.cinza, 1]]} />
      </Bloco>
      <Bloco titulo={T("Contratos que vencem até junho de 2027", "Contracts expiring by June 2027")} nota={T("Os sem renovação automática precisam de negociação antes do vencimento.", "Those without auto-renewal need to be renegotiated before they expire.")}>
        <Tabela linhas={proximos} colunas={[
          { t: T("Cliente", "Client"), f: (c) => c.cliente }, { t: T("Serviço", "Service"), f: (c) => tr(c.servico) }, { t: T("Vence em", "Ends on"), f: (c) => data(c.fim) },
          { t: T("Valor mensal", "Monthly value"), n: 1, f: (c) => brl(c.valor_mensal) },
          { t: T("Renovação", "Renewal"), f: (c) => (c.renovacao_automatica ? <span className="pilula recebido">{T("Automática", "Automatic")}</span> : <span className="pilula vencido">{T("Negociar", "Negotiate")}</span>) },
        ]} />
      </Bloco>
      <div className="duas">
        <Bloco titulo={T("Receita recorrente por linha de serviço", "Recurring revenue by service line")} nota={T("Contratos ativos, valor mensal", "Active contracts, monthly value")}><Barras itens={porLinha} total={r.mrr} /></Bloco>
        <Bloco titulo={T("Por que perdemos contratos", "Why we lost contracts")} nota={T("Encerrados e cancelados nos últimos 12 meses, por valor mensal", "Ended and cancelled in the last 12 months, by monthly value")}>
          <Barras itens={motivos} cor={C.coral} />
          <ul className="perdidos">{r.perdidos.map((c) => <li key={c.id}><span>{c.cliente}</span><em>{tr(c.status)} {T("em", "on")} {data(c.data_encerramento)}</em><b>{curto(c.valor_mensal)}</b></li>)}</ul>
        </Bloco>
      </div>
    </>
  );
}

/* =========================================================
   Aba Resultado (DRE)
   ========================================================= */
const PERIODOS_DRE = () => [["ano", T("2026 (jan a nov)", "2026 (Jan to Nov)"), MESES_2026], ["tri", T("Últimos 3 meses", "Last 3 months"), MESES_2026.slice(-3)], ["nov", T("Novembro", "November"), ["2026-11"]]];
function Resultado({ d }) {
  const [per, setPer] = useState("ano");
  const meses = PERIODOS_DRE().find((x) => x[0] === per)[2];
  const { porMes, tot } = useMemo(() => dreCalc(d, meses), [d, per]); // eslint-disable-line
  const anual = useMemo(() => dreCalc(d, MESES_2026).porMes, [d]);
  const rl = tot.rl || 1;
  const linhas = [
    { n: T("Receita bruta de serviços", "Gross service revenue"), v: tot.rb, tipo: "total" },
    { n: T("ISS", "Service tax (ISS)"), v: -tot.iss, tipo: "sub" }, { n: "PIS/COFINS", v: -tot.pis, tipo: "sub" },
    { n: T("Receita líquida", "Net revenue"), v: tot.rl, tipo: "total" },
    { n: T("Custo dos serviços prestados", "Cost of services"), v: -tot.custo, tipo: "linha" },
    { n: T("Lucro bruto", "Gross profit"), v: tot.lucroBruto, tipo: "total" },
    ...CENTROS_DESP.map((c) => ({ n: T(`Despesas ${c === "TI Interna" ? "de TI interna" : c === "Comercial" ? "comerciais" : c === "Marketing" ? "de marketing" : "administrativas"}`, `${tr(c)} expenses`), v: -(tot.despC[c] || 0), tipo: "sub" })),
    { n: "EBITDA", v: tot.ebitda, tipo: "destaque" },
    { n: T("Depreciação e amortização", "Depreciation and amortization"), v: -tot.dep, tipo: "linha" },
    { n: T("EBIT (lucro operacional)", "EBIT (operating profit)"), v: tot.ebit, tipo: "total" },
    { n: T("Resultado financeiro", "Net financial result"), v: -tot.fin, tipo: "linha" },
    { n: T("Lucro antes dos impostos", "Profit before tax"), v: tot.lair, tipo: "total" },
    { n: "IRPJ e CSLL", v: -tot.ir, tipo: "linha" },
    { n: T("Lucro líquido", "Net profit"), v: tot.ll, tipo: "destaque" },
  ];
  const maxAbs = Math.max(...linhas.map((l) => Math.abs(l.v)));
  const graf = anual.map((x) => ({ nome: mesNome(x.mes), EBITDA: x.ebitda, [T("Lucro líquido", "Net profit")]: x.ll, margem: x.rl ? x.ebitda / x.rl : 0 }));
  const rent = LINHAS_SERV.map((l) => {
    const rec = (tot.rbL[l] || 0) * (1 - ISS - PISCOFINS), cus = tot.custoL[l] || 0;
    return { l, rec, cus, mc: rec - cus, pc: rec ? (rec - cus) / rec : 0 };
  }).filter((x) => x.rec).sort((a, b) => b.pc - a.pc);
  const centros = agrupar([{ k: "Operações", v: tot.custo }, ...CENTROS_DESP.map((c) => ({ k: c, v: tot.despC[c] || 0 }))], "k", (x) => x.v);
  return (
    <>
      <div className="segmentos grande" role="group" aria-label={T("Período", "Period")}>
        {PERIODOS_DRE().map(([id, nome]) => <button key={id} className={per === id ? "ativo" : ""} onClick={() => setPer(id)}>{nome}</button>)}
      </div>
      <div className="kpis">
        <Kpi key={"a" + per} titulo={T("Receita líquida", "Net revenue")} valor={tot.rl} nota={T(`receita bruta de ${curto(tot.rb)}`, `gross revenue of ${curto(tot.rb)}`)} />
        <Kpi key={"b" + per} titulo={T("Margem bruta", "Gross margin")} valor={tot.lucroBruto / rl} formato={(v) => pct(v)} nota={curto(tot.lucroBruto)} />
        <Kpi key={"c" + per} titulo="EBITDA" valor={tot.ebitda} tom={tot.ebitda < 0 ? "ruim" : "bom"} nota={T(`margem de ${pct(tot.ebitda / rl)}`, `${pct(tot.ebitda / rl)} margin`)} />
        <Kpi key={"d" + per} titulo={T("Lucro líquido", "Net profit")} valor={tot.ll} tom={tot.ll < 0 ? "ruim" : "bom"} nota={T(`margem líquida de ${pct(tot.ll / rl)}`, `${pct(tot.ll / rl)} net margin`)} />
      </div>
      <div className="dre-grade">
        <Bloco titulo={T("Demonstração do resultado (DRE)", "Income statement")} nota={T("Valores do período e percentual sobre a receita líquida", "Period values and share of net revenue")}>
          <div className="tabela"><table className="dre">
            <thead><tr><th /><th className="num">{T("Valor", "Amount")}</th><th className="num">% RL</th><th className="dre-barra-th" /></tr></thead>
            <tbody>{linhas.map((l) => (
              <tr key={l.n} className={"dre-" + l.tipo}>
                <td>{l.n}</td><td className={"num" + (l.v < 0 ? " neg-suave" : "")}>{brl(l.v)}</td><td className="num">{pct(l.v / rl)}</td>
                <td className="dre-barra"><i style={{ width: `${(Math.abs(l.v) / maxAbs) * 100}%`, background: l.v < 0 ? C.despesa : l.tipo === "destaque" ? C.ouro : C.escuro }} /></td>
              </tr>
            ))}</tbody>
          </table></div>
          <p className="nota">{T("Premissas tributárias simplificadas: lucro real, ISS de 5%, PIS/COFINS de 9,25% sem créditos, IRPJ de 15% com adicional de 10% acima de R$ 20 mil por mês e CSLL de 9%. Compras de equipamentos entram como investimento e viram depreciação.",
            "Simplified tax assumptions: Brazilian actual-profit regime, 5% ISS, 9.25% PIS/COFINS without credits, 15% IRPJ plus 10% surtax above R$ 20K a month, and 9% CSLL. Equipment purchases are capitalized and depreciated.")}</p>
        </Bloco>
        <div className="pilha-dre">
          <Bloco titulo={T("Rentabilidade por linha de serviço", "Profitability by service line")} nota={T("Receita líquida menos custos diretos", "Net revenue minus direct costs")}>
            <ul className="rent">{rent.map((x, i) => (
              <li key={x.l}>
                <div className="rent-cab"><span>{tr(x.l)}{i === 0 && <em className="selo-ouro">{T("mais rentável", "most profitable")}</em>}</span><b>{pct(x.pc, 0)}</b></div>
                <div className="barras-trilho"><div style={{ width: `${Math.max(0, x.pc) * 100}%`, background: i === 0 ? C.ouro : C.escuro }} /></div>
                <p className="rent-n">{T(`${curto(x.mc)} de margem sobre ${curto(x.rec)} de receita líquida`, `${curto(x.mc)} margin on ${curto(x.rec)} net revenue`)}</p>
              </li>
            ))}</ul>
          </Bloco>
          <Bloco titulo={T("Centros de custo", "Cost centers")} nota={T("Onde a empresa mais gasta no período", "Where the company spends most in the period")}><Barras itens={centros} cor={C.escuro} total={tot.custo + tot.desp} /></Bloco>
        </div>
      </div>
      <Bloco titulo={T("EBITDA e lucro líquido por mês", "EBITDA and net profit by month")} nota={T("2026, com a margem EBITDA na linha", "2026, with EBITDA margin on the line")}>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={graf} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis yAxisId="v" {...eixo} tickFormatter={curto} width={78} />
            <YAxis yAxisId="p" orientation="right" {...eixo} tickFormatter={(v) => pct(v, 0)} width={44} />
            <Tooltip content={<Dica fmt={(v) => (Math.abs(v) < 2 ? pct(v) : brl(v))} />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <ReferenceLine yAxisId="v" y={0} stroke={C.cinza} />
            <Bar yAxisId="v" dataKey="EBITDA" fill={C.ouro} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Bar yAxisId="v" dataKey={T("Lucro líquido", "Net profit")} fill={C.escuro} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Line yAxisId="p" dataKey="margem" name={T("Margem EBITDA", "EBITDA margin")} stroke={C.verde} strokeWidth={2} dot={{ r: 3, fill: C.verde }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[["EBITDA", C.ouro], [T("Lucro líquido", "Net profit"), C.escuro], [T("Margem EBITDA", "EBITDA margin"), C.verde]]} />
      </Bloco>
    </>
  );
}
const LINHAS_SERV = ["Suporte gerenciado", "Cloud e infraestrutura", "Consultoria em dados", "Licenciamento de software", "Projetos de implantação"];

/* =========================================================
   Contas a pagar: fixas x variáveis e parcelas futuras
   ========================================================= */
function FixasParcelas({ d }) {
  const op = d.cp.filter((p) => !FORA_DRE.has(p.categoria) && MESES_2026.includes(p.competencia));
  const porMes = MESES_2026.map((mm) => ({ nome: mesNome(mm), [T("Fixas", "Fixed")]: soma(op.filter((p) => p.competencia === mm && p.tipo_despesa === "Fixa"), (p) => p.valor), [T("Variáveis", "Variable")]: soma(op.filter((p) => p.competencia === mm && p.tipo_despesa !== "Fixa"), (p) => p.valor) }));
  const fixas = soma(op.filter((p) => p.tipo_despesa === "Fixa"), (p) => p.valor), total = soma(op, (p) => p.valor);
  const grupos = {};
  d.cp.filter((p) => p.parcelas_total && ["A vencer", "Vencido"].includes(p.status)).forEach((p) => {
    const k = p.fornecedor + "|" + p.descricao.replace(/,? parcela \d+\/\d+/i, "");
    (grupos[k] ??= { fornecedor: p.fornecedor, item: p.descricao.replace(/,? parcela \d+\/\d+/i, ""), total: p.parcelas_total, restantes: 0, valor: 0, prox: p.data_vencimento, parcela: Number(p.valor), fim: p.data_vencimento });
    const g = grupos[k]; g.restantes++; g.valor += Number(p.valor); if (p.data_vencimento < g.prox) g.prox = p.data_vencimento; if (p.data_vencimento > g.fim) g.fim = p.data_vencimento;
  });
  const lista = Object.values(grupos).sort((a, b) => b.valor - a.valor);
  const kF = T("Fixas", "Fixed"), kV = T("Variáveis", "Variable");
  return (
    <div className="duas">
      <Bloco titulo={T("Despesas fixas e variáveis", "Fixed and variable spending")} nota={T(`${pct(fixas / (total || 1), 0)} das despesas de 2026 são fixas, ou seja, acontecem mesmo se a receita cair`, `${pct(fixas / (total || 1), 0)} of 2026 spending is fixed, so it stays even if revenue drops`)}>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={porMes} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} /><XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar dataKey={kF} stackId="a" fill={C.escuro} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey={kV} stackId="a" fill={C.ouroClaro} radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[kF, C.escuro], [kV, C.ouroClaro]]} />
      </Bloco>
      <Bloco titulo={T("Compromissos parcelados", "Installment commitments")} nota={T(`${curto(soma(lista, (g) => g.valor))} ainda a pagar em parcelas`, `${curto(soma(lista, (g) => g.valor))} still due in installments`)}>
        <ul className="parcelas">{lista.map((g) => (
          <li key={g.fornecedor + g.item}>
            <div className="parc-txt"><p>{g.item}</p><span>{g.fornecedor}</span></div>
            <div className="parc-prog"><div className="barras-trilho"><div style={{ width: `${((g.total - g.restantes) / g.total) * 100}%`, background: C.ouro }} /></div>
              <span>{T(`${g.total - g.restantes} de ${g.total} pagas, até ${mesNome(g.fim.slice(0, 7))}`, `${g.total - g.restantes} of ${g.total} paid, until ${mesNome(g.fim.slice(0, 7))}`)}</span></div>
            <div className="parc-v"><b>{curto(g.valor)}</b><span>{curto(g.parcela)}/{T("mês", "mo")}</span></div>
          </li>
        ))}</ul>
      </Bloco>
    </div>
  );
}

/* =========================================================
   Importar dados (planilha ou CSV), só grava com login
   ========================================================= */
const IMPORTAVEIS = () => [
  { t: "contas_receber", nome: T("Contas a receber", "Receivables"), pk: "id", cols: [["id", "texto", 1], ["cliente_id", "texto", 1, "clientes"], ["contrato_id", "texto", 0, "contratos"], ["nf", "int", 0], ["servico", "texto", 1], ["competencia", "mes", 1], ["data_emissao", "data", 1], ["data_vencimento", "data", 1], ["valor", "num", 1], ["data_recebimento", "data", 0], ["valor_recebido", "num", 0], ["status", "texto", 1], ["dias_atraso", "int", 0]] },
  { t: "contas_pagar", nome: T("Contas a pagar", "Payables"), pk: "id", cols: [["id", "texto", 1], ["fornecedor_id", "texto", 1, "fornecedores"], ["nf", "int", 0], ["po", "int", 0], ["descricao", "texto", 1], ["categoria", "texto", 1], ["centro_custo", "texto", 1], ["servico", "texto", 0], ["tipo_despesa", "texto", 1], ["parcela_atual", "int", 0], ["parcelas_total", "int", 0], ["competencia", "mes", 1], ["data_emissao", "data", 0], ["data_vencimento", "data", 1], ["valor", "num", 1], ["data_pagamento", "data", 0], ["valor_pago", "num", 0], ["status", "texto", 1]] },
  { t: "contratos", nome: T("Contratos", "Contracts"), pk: "id", cols: [["id", "texto", 1], ["cliente_id", "texto", 1, "clientes"], ["servico", "texto", 1], ["inicio", "data", 1], ["fim", "data", 1], ["valor_mensal", "num", 1], ["reajuste_pct", "num", 0], ["renovacao_automatica", "bool", 1], ["status", "texto", 1], ["data_encerramento", "data", 0], ["motivo_encerramento", "texto", 0]] },
  { t: "clientes", nome: T("Clientes", "Clients"), pk: "id", cols: [["id", "texto", 1], ["nome", "texto", 1], ["cnpj", "texto", 0], ["segmento", "texto", 0], ["cidade_uf", "texto", 0], ["prazo_pagamento_dias", "int", 0], ["limite_credito", "num", 0], ["data_cadastro", "data", 0], ["perfil_pagamento", "texto", 0]] },
  { t: "fornecedores", nome: T("Fornecedores", "Suppliers"), pk: "id", cols: [["id", "texto", 1], ["nome", "texto", 1], ["cnpj", "texto", 0], ["categoria", "texto", 1], ["cidade_uf", "texto", 0], ["prazo_pagamento_dias", "int", 0]] },
  { t: "lancamentos_contabeis", nome: T("Lançamentos contábeis", "Accounting entries"), pk: "id", cols: [["id", "texto", 1], ["competencia", "mes", 1], ["grupo", "texto", 1], ["conta", "texto", 1], ["centro_custo", "texto", 0], ["valor", "num", 1]] },
  { t: "movimentacoes_caixa", nome: T("Movimentações de caixa", "Cash movements"), pk: "id", cols: [["id", "texto", 1], ["data", "data", 1], ["tipo", "texto", 1], ["descricao", "texto", 1], ["valor", "num", 1]] },
  { t: "orcamento", nome: T("Orçamento", "Budget"), pk: "id", cols: [["id", "texto", 1], ["competencia", "mes", 1], ["centro_custo", "texto", 1], ["valor_orcado", "num", 1]] },
  { t: "extrato_bancario", nome: T("Extrato bancário", "Bank statement"), pk: "id", cols: [["id", "texto", 1], ["data", "data", 1], ["descricao", "texto", 1], ["valor", "num", 1], ["conciliado_com", "texto", 0], ["status", "texto", 1]] },
  { t: "fluxo_caixa", nome: T("Projeção de caixa", "Cash projection"), pk: "mes,cenario", cols: [["mes", "mes", 1], ["tipo", "texto", 1], ["cenario", "texto", 1], ["saldo_inicial", "num", 0], ["entradas", "num", 1], ["saidas", "num", 1], ["saldo_final", "num", 0]] },
];
const DADOS_TAB = { contas_receber: "cr", contas_pagar: "cp", contratos: "ct", clientes: "cli", fornecedores: "forn", lancamentos_contabeis: "lanc", movimentacoes_caixa: "movs", fluxo_caixa: "proj", orcamento: "orc", extrato_bancario: "extrato" };
function lerValor(v) {
  if (v == null) return "";
  if (v instanceof Date) return v;
  if (typeof v === "object") { if (v.result !== undefined) return lerValor(v.result); if (v.text) return String(v.text); if (v.richText) return v.richText.map((x) => x.text).join(""); return String(v); }
  return v;
}
function converter(v, tipo) {
  v = lerValor(v);
  if (v === "" || v === null) return { ok: true, v: null };
  if (tipo === "texto") return { ok: true, v: String(v).trim() };
  if (tipo === "num" || tipo === "int") {
    let n = v;
    if (typeof v === "string") { let s = v.replace(/[R$\s]/g, ""); if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", "."); else if (s.includes(",")) s = s.replace(",", "."); n = Number(s); }
    if (!Number.isFinite(n)) return { ok: false, msg: T("não é número", "not a number") };
    return { ok: true, v: tipo === "int" ? Math.round(n) : Math.round(n * 100) / 100 };
  }
  if (tipo === "bool") { const s = String(v).trim().toLowerCase(); if (["sim", "s", "true", "verdadeiro", "1", "yes", "y"].includes(s)) return { ok: true, v: true }; if (["não", "nao", "n", "false", "falso", "0", "no"].includes(s)) return { ok: true, v: false }; return { ok: false, msg: T("use sim ou não", "use yes or no") }; }
  if (tipo === "data" || tipo === "mes") {
    let a, m, dd = 1;
    if (v instanceof Date) { a = v.getUTCFullYear(); m = v.getUTCMonth() + 1; dd = v.getUTCDate(); }
    else if (typeof v === "number") { const dt = new Date(Math.round((v - 25569) * 864e5)); a = dt.getUTCFullYear(); m = dt.getUTCMonth() + 1; dd = dt.getUTCDate(); }
    else {
      const s = String(v).trim(); let x;
      if ((x = s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/))) { a = +x[1]; m = +x[2]; dd = +(x[3] || 1); }
      else if ((x = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) { a = +x[3]; m = +x[2]; dd = +x[1]; }
      else if ((x = s.match(/^(\d{1,2})\/(\d{4})$/))) { a = +x[2]; m = +x[1]; }
      else return { ok: false, msg: T("data inválida", "invalid date") };
    }
    if (!(m >= 1 && m <= 12 && dd >= 1 && dd <= 31)) return { ok: false, msg: T("data inválida", "invalid date") };
    const mm = String(m).padStart(2, "0");
    return { ok: true, v: tipo === "mes" ? `${a}-${mm}` : `${a}-${mm}-${String(dd).padStart(2, "0")}` };
  }
  return { ok: true, v };
}
function lerCSV(texto) {
  const linhas = texto.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ";" : ",";
  const parse = (l) => { const out = []; let cur = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  const cab = parse(linhas[0]).map((h) => h.trim().toLowerCase());
  return linhas.slice(1).map((l) => { const v = parse(l); return Object.fromEntries(cab.map((h, i) => [h, v[i] ?? ""])); });
}
async function lerPlanilha(arquivo) {
  if (/\.csv$/i.test(arquivo.name)) return lerCSV(await arquivo.text());
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await arquivo.arrayBuffer());
  const ws = wb.worksheets[0]; const cab = [];
  ws.getRow(1).eachCell({ includeEmpty: false }, (c, i) => { cab[i] = String(lerValor(c.value)).trim().toLowerCase(); });
  const out = [];
  ws.eachRow((row, n) => { if (n === 1) return; const o = {}; let tem = false; cab.forEach((h, i) => { if (!h) return; const v = row.getCell(i).value; if (v !== null && v !== undefined && v !== "") tem = true; o[h] = v; }); if (tem) out.push(o); });
  return out;
}
async function baixarModelo(def, d) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(def.t);
  ws.columns = def.cols.map(([k, tipo]) => ({ header: k, key: k, width: Math.max(14, k.length + 4), style: tipo === "data" ? { numFmt: "dd/mm/yyyy" } : tipo === "num" ? { numFmt: "#,##0.00" } : {} }));
  const ex = (d[DADOS_TAB[def.t]] || [])[0];
  if (ex) ws.addRow(Object.fromEntries(def.cols.map(([k, tipo]) => [k, tipo === "data" && ex[k] ? new Date(ex[k] + "T00:00:00Z") : tipo === "bool" ? (ex[k] ? "sim" : "não") : ex[k]])));
  ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1C1B19" } }; });
  const inst = wb.addWorksheet(T("Instruções", "Instructions"));
  inst.columns = [{ header: T("Coluna", "Column"), width: 24 }, { header: T("Tipo", "Type"), width: 16 }, { header: T("Obrigatória", "Required"), width: 12 }, { header: T("Observação", "Note"), width: 60 }];
  const nomeTipo = { texto: T("texto", "text"), num: T("número", "number"), int: T("número inteiro", "integer"), data: T("data", "date"), mes: T("mês (AAAA-MM)", "month (YYYY-MM)"), bool: T("sim ou não", "yes or no") };
  def.cols.forEach(([k, tipo, obr, ref]) => inst.addRow([k, nomeTipo[tipo], obr ? T("sim", "yes") : T("não", "no"), ref ? T(`precisa existir em ${ref}`, `must exist in ${ref}`) : k === "id" ? T("se o id já existir, a linha é atualizada; se não, é criada", "existing ids are updated; new ids are created") : ""]));
  inst.getRow(1).font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = `modelo_${def.t}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function Importar({ d, logado, onEntrar, recarregar }) {
  const defs = IMPORTAVEIS();
  const [tab, setTab] = useState(defs[0].t);
  const def = defs.find((x) => x.t === tab);
  const [res, setRes] = useState(null);
  const [lendo, setLendo] = useState(false);
  const [grava, setGrava] = useState({ estado: "", msg: "" });
  const [arrastando, setArrastando] = useState(false);
  const inputRef = useRef(null);
  const validar = (linhas) => {
    const ids = (k) => new Set((d[DADOS_TAB[k]] || []).map((x) => x.id));
    const refs = { clientes: ids("clientes"), contratos: ids("contratos"), fornecedores: ids("fornecedores") };
    if (tab === "clientes") linhas.forEach((l) => l.id && refs.clientes.add(String(l.id).trim()));
    if (tab === "fornecedores") linhas.forEach((l) => l.id && refs.fornecedores.add(String(l.id).trim()));
    if (tab === "contratos") linhas.forEach((l) => l.id && refs.contratos.add(String(l.id).trim()));
    const faltando = def.cols.filter(([k, , obr]) => obr && !(k in (linhas[0] || {}))).map(([k]) => k);
    const existentes = new Set((d[DADOS_TAB[tab]] || []).map((x) => (def.pk === "id" ? x.id : `${x.mes}|${x.cenario}`)));
    const out = linhas.map((l, i) => {
      const reg = {}, erros = [];
      def.cols.forEach(([k, tipo, obr, ref]) => {
        const c = converter(l[k], tipo);
        if (!c.ok) erros.push(`${k}: ${c.msg}`);
        else if (obr && (c.v === null || c.v === "")) erros.push(`${k}: ${T("obrigatório", "required")}`);
        else if (ref && c.v && !refs[ref].has(c.v)) erros.push(`${k}: ${T("não encontrado", "not found")} (${c.v})`);
        reg[k] = c.ok ? c.v : null;
      });
      const chave = def.pk === "id" ? reg.id : `${reg.mes}|${reg.cenario}`;
      return { n: i + 2, reg, erros, novo: !existentes.has(chave) };
    });
    return { linhas: out, faltando, validas: out.filter((x) => !x.erros.length) };
  };
  const abrir = async (arquivo) => {
    if (!arquivo) return;
    setLendo(true); setGrava({ estado: "", msg: "" });
    try { const linhas = await lerPlanilha(arquivo); setRes({ nome: arquivo.name, ...validar(linhas) }); }
    catch (e) { setRes({ nome: arquivo.name, erroGeral: T("Não consegui ler o arquivo. Use .xlsx ou .csv com a primeira linha de cabeçalho.", "Couldn't read the file. Use .xlsx or .csv with a header row.") }); }
    setLendo(false);
  };
  const gravar = async () => {
    if (!res?.validas.length) return;
    setGrava({ estado: "gravando", msg: "" });
    const regs = res.validas.map((x) => x.reg);
    for (let i = 0; i < regs.length; i += 500) {
      const { error } = await supabase.from(tab).upsert(regs.slice(i, i + 500), { onConflict: def.pk });
      if (error) { setGrava({ estado: "erro", msg: error.message }); return; }
    }
    setGrava({ estado: "ok", msg: T(`${regs.length} linhas gravadas em ${def.nome.toLowerCase()}. O painel já foi atualizado.`, `${regs.length} rows saved to ${def.nome.toLowerCase()}. The dashboard is up to date.`) });
    setRes(null); recarregar();
  };
  const erros = res?.linhas?.filter((x) => x.erros.length) || [];
  const mostra = res?.linhas ? [...erros, ...res.linhas.filter((x) => !x.erros.length)].slice(0, 30) : [];
  const colsPrev = def.cols.slice(0, 5).map(([k]) => k);
  return (
    <>
      {!logado && (
        <div className="aviso-info"><IconeAnimado tipo="relogio" tam={28} />
          <p>{T("No modo visitante você pode baixar os modelos e testar a validação de um arquivo. Para gravar no banco, é preciso entrar com login.", "In guest mode you can download templates and test file validation. Saving to the database requires signing in.")}</p>
          <button className="btn-linha" onClick={onEntrar}>{T("Entrar", "Sign in")}</button></div>
      )}
      <div className="passos">
        <section className="bloco passo-b">
          <span className="passo-n">1</span>
          <h2>{T("Escolha o que vai atualizar", "Choose what to update")}</h2>
          <div className="opcoes-tab">{defs.map((x) => <button key={x.t} className={x.t === tab ? "ativo" : ""} onClick={() => { setTab(x.t); setRes(null); setGrava({ estado: "", msg: "" }); }}>{x.nome}<small>{(d[DADOS_TAB[x.t]] || []).length} {T("linhas hoje", "rows today")}</small></button>)}</div>
        </section>
        <section className="bloco passo-b">
          <span className="passo-n">2</span>
          <h2>{T("Preencha o modelo", "Fill in the template")}</h2>
          <p className="suave">{T("O modelo vem com as colunas certas, um exemplo e uma aba de instruções. Se o id já existir, a linha é atualizada.", "The template has the right columns, an example and an instructions tab. Existing ids are updated.")}</p>
          <button className="btn-linha" onClick={() => baixarModelo(def, d)}>{T(`Baixar modelo de ${def.nome.toLowerCase()}`, `Download ${def.nome.toLowerCase()} template`)}</button>
        </section>
        <section className="bloco passo-b">
          <span className="passo-n">3</span>
          <h2>{T("Envie o arquivo", "Upload the file")}</h2>
          <label className={"soltar" + (arrastando ? " ativo" : "")} onDragOver={(e) => { e.preventDefault(); setArrastando(true); }} onDragLeave={() => setArrastando(false)}
            onDrop={(e) => { e.preventDefault(); setArrastando(false); abrir(e.dataTransfer.files[0]); }}>
            <input ref={inputRef} type="file" accept=".xlsx,.csv" onChange={(e) => { abrir(e.target.files[0]); e.target.value = ""; }} />
            <IconeAnimado tipo={lendo ? "ampulheta" : "barras"} tam={30} />
            <b>{lendo ? T("Lendo o arquivo...", "Reading the file...") : T("Arraste aqui ou toque para escolher", "Drop here or tap to choose")}</b>
            <span>{T("Planilha .xlsx ou .csv", ".xlsx or .csv file")}</span>
          </label>
        </section>
      </div>
      {grava.estado === "ok" && <div className="veredito bom" role="status"><IconeAnimado tipo="ok" tam={30} /><p>{grava.msg}</p></div>}
      {grava.estado === "erro" && <div className="veredito ruim" role="alert"><IconeAnimado tipo="alerta" tam={30} /><p>{T("O banco recusou a gravação:", "The database rejected the save:")} {grava.msg}</p></div>}
      {res?.erroGeral && <div className="veredito ruim" role="alert"><IconeAnimado tipo="alerta" tam={30} /><p>{res.erroGeral}</p></div>}
      {res?.linhas && (
        <Bloco titulo={T(`Conferência de ${res.nome}`, `Check of ${res.nome}`)} nota={def.nome}
          acao={<button className="btn-ouro pequeno" disabled={!logado || !res.validas.length || grava.estado === "gravando"} onClick={gravar}>
            {grava.estado === "gravando" ? T("Gravando...", "Saving...") : T(`Gravar ${res.validas.length} linhas válidas`, `Save ${res.validas.length} valid rows`)}</button>}>
          <div className="conf-resumo">
            <span className="pilula recebido">{res.validas.filter((x) => x.novo).length} {T("novas", "new")}</span>
            <span className="pilula a-vencer">{res.validas.filter((x) => !x.novo).length} {T("atualizações", "updates")}</span>
            <span className={"pilula " + (erros.length ? "vencido" : "")}>{erros.length} {T("com erro", "with errors")}</span>
            {res.faltando.length > 0 && <span className="pilula vencido">{T("Colunas obrigatórias ausentes:", "Missing required columns:")} {res.faltando.join(", ")}</span>}
            {!logado && <span className="suave">{T("Entre com login para gravar.", "Sign in to save.")}</span>}
          </div>
          <Tabela linhas={mostra} colunas={[{ t: T("Linha", "Row"), f: (x) => x.n }, ...colsPrev.map((k) => ({ t: k, f: (x) => (x.reg[k] === null || x.reg[k] === undefined ? "—" : String(x.reg[k])) })),
            { t: T("Situação", "Result"), f: (x) => (x.erros.length ? <span className="erro-celula">{x.erros.join("; ")}</span> : <span className={"pilula " + (x.novo ? "recebido" : "a-vencer")}>{x.novo ? T("Nova", "New") : T("Atualiza", "Update")}</span>) }]} />
          {res.linhas.length > 30 && <p className="nota">{T(`Mostrando as primeiras 30 de ${res.linhas.length} linhas, com os erros primeiro.`, `Showing the first 30 of ${res.linhas.length} rows, errors first.`)}</p>}
        </Bloco>
      )}
      <p className="nota">{T("Depois de gravar, o caixa realizado, a DRE, os contratos e os indicadores se recalculam sozinhos. A projeção de caixa (cenários) é atualizada pela opção Projeção de caixa.", "After saving, actual cash, the income statement, contracts and metrics recalculate automatically. The cash projection (scenarios) is updated through the Cash projection option.")}</p>
    </>
  );
}


/* =========================================================
   Orçamento: orçado x realizado por centro de custo
   ========================================================= */
const CENTROS_TODOS = ["Operações", "Comercial", "Marketing", "Administrativo", "TI Interna"];
function realizadoCentros(d) {
  const r = {};
  d.cp.forEach((p) => { if (FORA_DRE.has(p.categoria) || !CENTROS_TODOS.includes(p.centro_custo)) return; ((r[p.centro_custo] ??= {})[p.competencia] = (r[p.centro_custo]?.[p.competencia] || 0) + Number(p.valor)); });
  return r;
}
function resumoOrcamento(d, meses = MESES_2026) {
  const real = realizadoCentros(d);
  const orc = {}; d.orc.forEach((o) => { ((orc[o.centro_custo] ??= {})[o.competencia] = Number(o.valor_orcado)); });
  const linhas = CENTROS_TODOS.map((c) => {
    const o = soma(meses, (mm) => orc[c]?.[mm] || 0), rr = soma(meses, (mm) => real[c]?.[mm] || 0);
    return { centro: c, orcado: o, realizado: rr, desvio: rr - o, pct: o ? rr / o : 0 };
  });
  return { real, orc, linhas, orcado: soma(linhas, (x) => x.orcado), realizado: soma(linhas, (x) => x.realizado) };
}
const situacaoOrc = (p) => (p > 1.05 ? ["estourado", T("Estourado", "Over budget")] : p > 1 ? ["atencao", T("Atenção", "Watch")] : ["dentro", T("Dentro", "On budget")]);
function Orcamento({ d }) {
  const r = useMemo(() => resumoOrcamento(d), [d]);
  const [centro, setCentro] = useState("");
  const acima = r.linhas.filter((x) => x.pct > 1);
  const graf = MESES_2026.map((mm) => {
    const cs = centro ? [centro] : CENTROS_TODOS;
    return { nome: mesNome(mm), [T("Realizado", "Actual")]: soma(cs, (c) => r.real[c]?.[mm] || 0), [T("Orçado", "Budget")]: soma(cs, (c) => r.orc[c]?.[mm] || 0) };
  });
  const kR = T("Realizado", "Actual"), kO = T("Orçado", "Budget");
  return (
    <>
      <div className="kpis">
        <Kpi titulo={T("Orçado jan a nov/26", "Budget Jan to Nov 2026")} valor={r.orcado} />
        <Kpi titulo={T("Realizado", "Actual")} valor={r.realizado} nota={T(`${pct(r.realizado / r.orcado)} do orçado`, `${pct(r.realizado / r.orcado)} of budget`)} />
        <Kpi titulo={T("Desvio", "Variance")} valor={r.realizado - r.orcado} formato={comSinal} tom={r.realizado > r.orcado ? "ruim" : "bom"} nota={T("positivo é gasto acima do orçado", "positive means spending above budget")} />
        <Kpi titulo={T("Centros acima do orçamento", "Cost centers over budget")} valor={acima.length} formato={(v) => num(v)} tom={acima.length ? "ruim" : "bom"} nota={acima.map((x) => tr(x.centro)).join(", ") || T("nenhum", "none")} />
      </div>
      <Bloco titulo={T("Orçado × realizado por centro de custo", "Budget vs actual by cost center")} nota={T("Acumulado de janeiro a novembro. Acima de 105% do orçado o centro aparece como estourado.", "January to November. Above 105% of budget a center shows as over budget.")}>
        <ul className="orc-lista">{r.linhas.map((x) => { const [cls, txt] = situacaoOrc(x.pct); return (
          <li key={x.centro}>
            <div className="orc-cab"><b>{tr(x.centro)}</b><span className={"orc-sit " + cls}>{txt}</span></div>
            <div className="orc-trilho"><div className={"orc-barra " + cls} style={{ width: `${Math.min(x.pct, 1.3) / 1.3 * 100}%` }} /><i style={{ left: `${100 / 1.3}%` }} /></div>
            <div className="orc-num"><span>{curto(x.realizado)} {T("de", "of")} {curto(x.orcado)}</span><b className={x.desvio > 0 ? "neg" : "pos"}>{comSinal(x.desvio)} ({pct(x.pct - 1)})</b></div>
          </li>); })}</ul>
      </Bloco>
      <Bloco titulo={T("Desvio mês a mês", "Monthly variance")} nota={T("Quanto cada centro gastou acima (vermelho) ou abaixo (verde) do orçado em cada mês", "How much each center spent above (red) or below (green) budget each month")}>
        <div className="tabela"><table className="mapa">
          <thead><tr><th />{MESES_2026.map((mm) => <th key={mm}>{mesNome(mm)}</th>)}</tr></thead>
          <tbody>{CENTROS_TODOS.map((c) => (
            <tr key={c}><td>{tr(c)}</td>{MESES_2026.map((mm) => {
              const o = r.orc[c]?.[mm] || 0, rr = r.real[c]?.[mm] || 0, p = o ? rr / o - 1 : 0, a = Math.min(Math.abs(p) / 0.3, 1);
              return <td key={mm} title={`${brl(rr)} / ${brl(o)}`} style={{ background: p > 0 ? `rgba(208,96,63,${0.08 + a * 0.55})` : `rgba(78,143,100,${0.08 + a * 0.45})` }}>{p > 0 ? "+" : ""}{num(p * 100, 0)}%</td>;
            })}</tr>
          ))}</tbody>
        </table></div>
      </Bloco>
      <Bloco titulo={T("Orçado e realizado por mês", "Budget and actual by month")} acao={
        <div className="segmentos"><button className={!centro ? "ativo" : ""} onClick={() => setCentro("")}>{T("Todos", "All")}</button>{CENTROS_TODOS.map((c) => <button key={c} className={centro === c ? "ativo" : ""} onClick={() => setCentro(c)}>{tr(c)}</button>)}</div>}>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={graf} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} /><XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar dataKey={kR} fill={C.escuro} radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Line dataKey={kO} stroke={C.ouro} strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: C.ouro }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[[kR, C.escuro], [kO, C.ouro]]} />
      </Bloco>
    </>
  );
}

/* =========================================================
   Aprovações de pagamento (alçadas por perfil)
   ========================================================= */
const PAPEIS = ["Analista", "Gestor", "Diretoria", "Auditoria"];
const podeAprovar = (p, v) => p === "Diretoria" || (p === "Gestor" && v <= 100000);
const podeLancar = (p) => ["Analista", "Gestor", "Diretoria"].includes(p);
const nivelPara = (v) => (v <= 10000 ? "Automática" : v <= 100000 ? "Gestor" : "Diretoria");
function Aprovacoes({ d, papel, nome, logado, recarregar }) {
  const [verComo, setVerComo] = useState("Gestor");
  const efetivo = logado ? papel : verComo;
  const [local, setLocal] = useState(null);
  const lista = local || d.sol;
  const [motivo, setMotivo] = useState({});
  const [msg, setMsg] = useState(null);
  const [nova, setNova] = useState({ fornecedor_id: "", descricao: "", centro_custo: "Operações", valor: "", vencimento: "2026-12-20" });
  const forn = Object.fromEntries(d.forn.map((f) => [f.id, f.nome]));
  const pend = lista.filter((s) => s.status === "Aguardando aprovação").sort((a, b) => b.valor - a.valor);
  const decididas = lista.filter((s) => s.status !== "Aguardando aprovação").sort((a, b) => (b.data_decisao || "").localeCompare(a.data_decisao || ""));
  const tempo = media(decididas.filter((s) => s.data_decisao && s.aprovador !== "Regra automática").map((s) => dias(s.data_solicitacao, s.data_decisao)));
  const decidir = async (s, status) => {
    const mudanca = { status, aprovador: logado ? nome : `${T("Você", "You")} (${tr(efetivo)})`, data_decisao: "2026-12-01", motivo: status === "Reprovado" ? motivo[s.id] || T("Sem justificativa", "No reason given") : null };
    if (!logado) { setLocal(lista.map((x) => (x.id === s.id ? { ...x, ...mudanca } : x))); setMsg({ ok: true, t: T("Simulação: no modo visitante nada é gravado.", "Simulation: nothing is saved in guest mode.") }); return; }
    const { error } = await supabase.from("solicitacoes_pagamento").update(mudanca).eq("id", s.id);
    if (error) setMsg({ ok: false, t: T("O banco recusou: sua alçada não cobre este valor.", "Rejected by the database: this amount is above your approval limit.") });
    else { setMsg({ ok: true, t: status === "Aprovado" ? T("Aprovado e registrado na auditoria.", "Approved and logged in the audit trail.") : T("Reprovado e registrado na auditoria.", "Rejected and logged in the audit trail.") }); recarregar(); }
  };
  const solicitar = async () => {
    const v = Number(String(nova.valor).replace(/\./g, "").replace(",", "."));
    if (!nova.fornecedor_id || !nova.descricao || !(v > 0)) { setMsg({ ok: false, t: T("Preencha fornecedor, descrição e valor.", "Fill in supplier, description and amount.") }); return; }
    const nivel = nivelPara(v);
    const reg = { id: `SP${Date.now().toString().slice(-7)}`, data_solicitacao: "2026-12-01", solicitante: logado ? nome : T("Você", "You"), ...nova, valor: v, nivel_exigido: nivel,
      status: nivel === "Automática" ? "Aprovado" : "Aguardando aprovação", aprovador: nivel === "Automática" ? "Regra automática" : null, data_decisao: nivel === "Automática" ? "2026-12-01" : null, motivo: null };
    if (!logado) { setLocal([reg, ...lista]); setMsg({ ok: true, t: T("Simulação: solicitação criada só nesta tela.", "Simulation: request created on this screen only.") }); }
    else { const { error } = await supabase.from("solicitacoes_pagamento").insert(reg); if (error) { setMsg({ ok: false, t: error.message }); return; } setMsg({ ok: true, t: nivel === "Automática" ? T("Até R$ 10 mil: aprovada automaticamente.", "Up to R$ 10K: approved automatically.") : T(`Enviada para aprovação (${nivel}).`, `Sent for approval (${nivel}).`) }); recarregar(); }
    setNova({ ...nova, descricao: "", valor: "" });
  };
  return (
    <>
      <div className="perfil-barra">
        <div><p className="kpi-t">{T("Seu perfil", "Your role")}</p><b>{logado ? (nome && nome.includes("(") ? nome : `${nome || ""} (${tr(papel)})`) : T("Visitante", "Guest")}</b></div>
        {!logado && <div className="ver-como"><span>{T("Ver a tela como", "Preview as")}</span><div className="segmentos">{PAPEIS.map((p) => <button key={p} className={verComo === p ? "ativo" : ""} onClick={() => setVerComo(p)}>{tr(p)}</button>)}</div></div>}
        <ul className="alcadas">
          <li><b>{T("Até R$ 10 mil", "Up to R$ 10K")}</b>{T("aprovação automática", "automatic approval")}</li>
          <li><b>{T("Até R$ 100 mil", "Up to R$ 100K")}</b>{T("Gestor ou Diretoria", "Manager or Board")}</li>
          <li><b>{T("Acima de R$ 100 mil", "Above R$ 100K")}</b>{T("só Diretoria", "Board only")}</li>
        </ul>
      </div>
      {msg && <div className={"veredito " + (msg.ok ? "bom" : "ruim")} role="status"><IconeAnimado tipo={msg.ok ? "ok" : "alerta"} tam={28} /><p>{msg.t}</p></div>}
      <div className="kpis">
        <Kpi titulo={T("Aguardando aprovação", "Awaiting approval")} valor={soma(pend, (s) => s.valor)} nota={T(`${pend.length} solicitações`, `${pend.length} requests`)} />
        <Kpi titulo={T("Aprovadas em novembro", "Approved in November")} valor={decididas.filter((s) => s.status !== "Reprovado").length} formato={(v) => num(v)} />
        <Kpi titulo={T("Reprovadas", "Rejected")} valor={decididas.filter((s) => s.status === "Reprovado").length} formato={(v) => num(v)} />
        <Kpi titulo={T("Tempo médio de aprovação", "Average approval time")} valor={tempo} formato={(v) => `${num(v, 1)} ${T("dias", "days")}`} />
      </div>
      <div className="aprov-grade">
        <Bloco titulo={T("Fila de aprovação", "Approval queue")} nota={T("Maiores valores primeiro. Os botões respeitam a alçada do seu perfil.", "Largest amounts first. Buttons follow your role's approval limit.")}>
          {!pend.length && <p className="vazio">{T("Nada aguardando aprovação.", "Nothing awaiting approval.")}</p>}
          <ul className="fila-aprov">{pend.map((s) => { const pode = podeAprovar(efetivo, s.valor); return (
            <li key={s.id}>
              <div className="fa-topo"><div><p className="fa-forn">{forn[s.fornecedor_id]}</p><p className="suave">{s.descricao}, {tr(s.centro_custo)}</p></div><b className="fa-valor">{brl(s.valor)}</b></div>
              <div className="fa-meta"><span>{T("Pedido por", "Requested by")} {s.solicitante} {T("em", "on")} {data(s.data_solicitacao)}</span><span>{T("Vence", "Due")} {data(s.vencimento)}</span><span className={"pilula " + (s.nivel_exigido === "Diretoria" ? "vencido" : "a-vencer")}>{T("Alçada", "Level")}: {tr(s.nivel_exigido)}</span></div>
              {pode ? (
                <div className="fa-acoes">
                  <input placeholder={T("Motivo, se for reprovar", "Reason, if rejecting")} value={motivo[s.id] || ""} onChange={(e) => setMotivo({ ...motivo, [s.id]: e.target.value })} />
                  <button className="btn-linha" onClick={() => decidir(s, "Reprovado")}>{T("Reprovar", "Reject")}</button>
                  <button className="btn-ouro pequeno" onClick={() => decidir(s, "Aprovado")}>{T("Aprovar", "Approve")}</button>
                </div>
              ) : <p className="fa-bloq">{efetivo === "Auditoria" ? T("Auditoria só consulta.", "Audit is read-only.") : T(`Acima da alçada de ${tr(efetivo)}. Precisa de ${tr(s.nivel_exigido)}.`, `Above the ${tr(efetivo)} limit. Needs ${tr(s.nivel_exigido)}.`)}</p>}
            </li>); })}</ul>
        </Bloco>
        <Bloco titulo={T("Nova solicitação", "New request")} nota={T("A alçada é definida pelo valor.", "The approval level is set by the amount.")}>
          {podeLancar(efetivo) ? (
            <div className="form">
              <label>{T("Fornecedor", "Supplier")}<select value={nova.fornecedor_id} onChange={(e) => setNova({ ...nova, fornecedor_id: e.target.value })}><option value="">{T("Escolha", "Choose")}</option>{d.forn.filter((f) => !["Folha e encargos", "Impostos sobre faturamento", "IRPJ e CSLL", "Empréstimos"].includes(f.categoria)).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
              <label>{T("Descrição", "Description")}<input value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} /></label>
              <div className="form-2">
                <label>{T("Centro de custo", "Cost center")}<select value={nova.centro_custo} onChange={(e) => setNova({ ...nova, centro_custo: e.target.value })}>{CENTROS_TODOS.map((c) => <option key={c} value={c}>{tr(c)}</option>)}</select></label>
                <label>{T("Valor (R$)", "Amount (R$)")}<input inputMode="decimal" value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value })} placeholder="25.000,00" /></label>
              </div>
              <label>{T("Vencimento", "Due date")}<input type="date" value={nova.vencimento} onChange={(e) => setNova({ ...nova, vencimento: e.target.value })} /></label>
              <button className="btn-ouro" onClick={solicitar}>{T("Enviar solicitação", "Submit request")}</button>
            </div>
          ) : <p className="vazio">{T("O perfil Auditoria não cria solicitações.", "The Audit role can't create requests.")}</p>}
        </Bloco>
      </div>
      <Bloco titulo={T("Histórico de decisões", "Decision history")}>
        <Tabela linhas={decididas} colunas={[
          { t: T("Data", "Date"), f: (s) => data(s.data_decisao) }, { t: T("Fornecedor", "Supplier"), f: (s) => forn[s.fornecedor_id] }, { t: T("Descrição", "Description"), f: (s) => s.descricao },
          { t: T("Valor", "Amount"), n: 1, f: (s) => brl(s.valor) }, { t: T("Aprovador", "Approver"), f: (s) => s.aprovador }, { t: "Status", f: (s) => <Status s={s.status} /> }, { t: T("Motivo", "Reason"), f: (s) => s.motivo || "—" },
        ]} />
      </Bloco>
    </>
  );
}

/* =========================================================
   Conciliação bancária
   ========================================================= */
function conciliar(d, extrato) {
  const usados = new Set(extrato.filter((e) => e.conciliado_com).map((e) => e.conciliado_com));
  const sistema = [
    ...d.cr.filter((r) => r.data_recebimento && Number(r.valor_recebido)).map((r) => ({ id: r.id, data: r.data_recebimento, valor: Number(r.valor_recebido), desc: `${T("Recebimento", "Receipt")} NF ${r.nf}, ${r.cliente}` })),
    ...d.cp.filter((p) => p.data_pagamento && Number(p.valor_pago)).map((p) => ({ id: p.id, data: p.data_pagamento, valor: -Number(p.valor_pago), desc: `${T("Pagamento", "Payment")} ${p.fornecedor}, ${p.descricao}` })),
  ];
  const datas = extrato.map((e) => e.data).sort(); const ini = datas[0], fim = datas.at(-1);
  const sugestoes = [], soBanco = [];
  extrato.filter((e) => e.status !== "Conciliado").forEach((e) => {
    const c = sistema.find((s) => !usados.has(s.id) && Math.abs(s.valor - Number(e.valor)) < 0.01 && Math.abs(dias(s.data, e.data)) <= 3);
    if (c) { usados.add(c.id); sugestoes.push({ e, s: c }); } else soBanco.push(e);
  });
  const soSistema = ini ? sistema.filter((s) => s.data >= ini && s.data <= fim && !usados.has(s.id)) : [];
  return { conciliados: extrato.filter((e) => e.status === "Conciliado"), sugestoes, soBanco, soSistema, sistema };
}
function lerOFX(texto) {
  return [...texto.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map((m, i) => {
    const tag = (t) => (m[1].match(new RegExp(`<${t}>([^<\\r\\n]*)`, "i")) || [])[1]?.trim();
    const dt = tag("DTPOSTED") || "";
    return { id: `EX${tag("FITID") || i}`, data: `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}`, descricao: tag("MEMO") || tag("NAME") || "", valor: Number(String(tag("TRNAMT")).replace(",", ".")), conciliado_com: null, status: "Pendente" };
  });
}
function gerarOFX(extrato) {
  const l = extrato.map((e) => `<STMTTRN>\n<TRNTYPE>${e.valor < 0 ? "DEBIT" : "CREDIT"}\n<DTPOSTED>${e.data.replace(/-/g, "")}120000\n<TRNAMT>${Number(e.valor).toFixed(2)}\n<FITID>${e.id.replace("EX", "")}\n<MEMO>${e.descricao}\n</STMTTRN>`).join("\n");
  return `OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nENCODING:USASCII\n\n<OFX>\n<BANKMSGSRSV1><STMTTRNRS><STMTRS>\n<CURDEF>BRL\n<BANKACCTFROM><BANKID>999<ACCTID>12345-6</BANKACCTFROM>\n<BANKTRANLIST>\n${l}\n</BANKTRANLIST>\n</STMTRS></STMTTRNRS></BANKMSGSRSV1>\n</OFX>\n`;
}
function Conciliacao({ d, logado, papel, recarregar }) {
  const [extrato, setExtrato] = useState(d.extrato);
  const [origem, setOrigem] = useState("banco");
  const [vista, setVista] = useState("sug");
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (origem === "banco") setExtrato(d.extrato); }, [d.extrato]); // eslint-disable-line
  const r = useMemo(() => conciliar(d, extrato), [d, extrato]);
  const total = extrato.length, ok = r.conciliados.length;
  const difBanco = soma(r.soBanco, (e) => e.valor), difSist = soma(r.soSistema, (s) => s.valor);
  const podeGravar = logado && podeLancar(papel);
  const aplicar = async () => {
    const novos = extrato.map((e) => { const s = r.sugestoes.find((x) => x.e.id === e.id); return s ? { ...e, conciliado_com: s.s.id, status: "Conciliado" } : e; });
    if (!podeGravar || origem !== "banco") { setExtrato(novos); setMsg({ ok: true, t: T(`${r.sugestoes.length} lançamentos conciliados nesta tela (simulação, nada foi gravado).`, `${r.sugestoes.length} items reconciled on this screen (simulation, nothing saved).`) }); return; }
    const { error } = await supabase.from("extrato_bancario").upsert(novos.filter((e) => r.sugestoes.some((x) => x.e.id === e.id)), { onConflict: "id" });
    if (error) setMsg({ ok: false, t: error.message }); else { setMsg({ ok: true, t: T(`${r.sugestoes.length} lançamentos conciliados e registrados na auditoria.`, `${r.sugestoes.length} items reconciled and logged.`) }); recarregar(); }
  };
  const abrirArquivo = async (arq) => {
    if (!arq) return;
    try {
      const texto = await arq.text();
      const linhas = /<OFX>/i.test(texto) ? lerOFX(texto) : lerCSV(texto).map((x, i) => ({ id: `EXU${i + 1}`, data: converter(x.data, "data").v, descricao: x.descricao || x.historico || "", valor: converter(x.valor, "num").v, conciliado_com: null, status: "Pendente" }));
      if (!linhas.length || linhas.some((x) => !x.data || x.valor == null)) throw new Error("x");
      setExtrato(linhas); setOrigem("arquivo"); setVista("sug"); setMsg({ ok: true, t: T(`${linhas.length} lançamentos lidos de ${arq.name}. Confira as sugestões abaixo.`, `${linhas.length} items read from ${arq.name}. Check the suggestions below.`) });
    } catch { setMsg({ ok: false, t: T("Não consegui ler o extrato. Use OFX do banco ou CSV com as colunas data, descricao e valor.", "Couldn't read the statement. Use a bank OFX or a CSV with date, description and amount columns.") }); }
  };
  const baixarOFX = () => { const url = URL.createObjectURL(new Blob([gerarOFX(d.extrato.map((e) => ({ ...e })))], { type: "application/x-ofx" })); const a = document.createElement("a"); a.href = url; a.download = "extrato_exemplo_nov2026.ofx"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  const VISTAS = [["sug", T("Sugestões automáticas", "Automatic matches"), r.sugestoes.length], ["banco", T("Só no banco", "Bank only"), r.soBanco.length], ["sist", T("Só no sistema", "System only"), r.soSistema.length], ["ok", T("Já conciliados", "Reconciled"), ok]];
  return (
    <>
      <div className="kpis">
        <Kpi titulo={T("Lançamentos no extrato", "Statement lines")} valor={total} formato={(v) => num(v)} nota={origem === "banco" ? T("Banco Horizonte, novembro de 2026", "Banco Horizonte, November 2026") : T("arquivo enviado agora", "file just uploaded")} />
        <Kpi titulo={T("Conciliados", "Reconciled")} valor={total ? ok / total : 0} formato={(v) => pct(v, 0)} tom="bom" nota={T(`${ok} de ${total}`, `${ok} of ${total}`)} />
        <Kpi titulo={T("Sugestões automáticas", "Automatic matches")} valor={r.sugestoes.length} formato={(v) => num(v)} nota={T("mesmo valor e data até 3 dias de diferença", "same amount, dates within 3 days")} />
        <Kpi titulo={T("Divergências", "Mismatches")} valor={r.soBanco.length + r.soSistema.length} formato={(v) => num(v)} tom={r.soBanco.length + r.soSistema.length ? "ruim" : "bom"} nota={T(`${curto(difBanco)} só no banco, ${curto(difSist)} só no sistema`, `${curto(difBanco)} bank only, ${curto(difSist)} system only`)} />
      </div>
      {msg && <div className={"veredito " + (msg.ok ? "bom" : "ruim")} role="status"><IconeAnimado tipo={msg.ok ? "ok" : "alerta"} tam={28} /><p>{msg.t}</p></div>}
      <div className="conc-acoes">
        <div className="segmentos">{VISTAS.map(([id, n, q]) => <button key={id} className={vista === id ? "ativo" : ""} onClick={() => setVista(id)}>{n} <em>{q}</em></button>)}</div>
        <div className="conc-botoes">
          <button className="btn-linha" onClick={baixarOFX}>{T("Baixar extrato de exemplo (OFX)", "Download sample statement (OFX)")}</button>
          <label className="btn-linha arquivo">{T("Enviar extrato OFX ou CSV", "Upload OFX or CSV statement")}<input type="file" accept=".ofx,.csv,.txt" onChange={(e) => { abrirArquivo(e.target.files[0]); e.target.value = ""; }} /></label>
          {origem === "arquivo" && <button className="btn-linha" onClick={() => { setExtrato(d.extrato); setOrigem("banco"); setMsg(null); }}>{T("Voltar ao extrato salvo", "Back to saved statement")}</button>}
          {r.sugestoes.length > 0 && <button className="btn-ouro pequeno" onClick={aplicar}>{T(`Conciliar ${r.sugestoes.length} sugestões`, `Reconcile ${r.sugestoes.length} matches`)}</button>}
        </div>
      </div>
      <Bloco>
        {vista === "sug" && <Tabela linhas={r.sugestoes} colunas={[
          { t: T("Data no banco", "Bank date"), f: (x) => data(x.e.data) }, { t: T("Extrato", "Statement"), f: (x) => x.e.descricao }, { t: T("Valor", "Amount"), n: 1, f: (x) => <span className={x.e.valor < 0 ? "neg-suave" : ""}>{brl(x.e.valor)}</span> },
          { t: T("Casa com", "Matches"), f: (x) => <span className="casa">{x.s.desc}<small>{data(x.s.data)}</small></span> }]} />}
        {vista === "banco" && <Tabela linhas={r.soBanco} colunas={[
          { t: T("Data", "Date"), f: (e) => data(e.data) }, { t: T("Extrato", "Statement"), f: (e) => e.descricao }, { t: T("Valor", "Amount"), n: 1, f: (e) => <span className={e.valor < 0 ? "neg-suave" : ""}>{brl(e.valor)}</span> },
          { t: T("O que fazer", "What to do"), f: (e) => <span className="dica-acao">{/TARIFA/i.test(e.descricao) ? T("Lançar a tarifa no contas a pagar", "Book the fee in payables") : /RENDIMENTO/i.test(e.descricao) ? T("Lançar como receita financeira", "Book as financial income") : /ESTORNO|DEVOLVID/i.test(e.descricao) ? T("Verificar qual pagamento voltou", "Find which payment bounced") : T("Identificar o cliente com o banco", "Identify the payer with the bank")}</span> }]} />}
        {vista === "sist" && <Tabela linhas={r.soSistema} colunas={[
          { t: T("Data", "Date"), f: (s) => data(s.data) }, { t: T("Lançamento no sistema", "System entry"), f: (s) => s.desc }, { t: T("Valor", "Amount"), n: 1, f: (s) => brl(s.valor) },
          { t: T("O que fazer", "What to do"), f: () => <span className="dica-acao">{T("Confirmar se o pagamento saiu de fato", "Check whether the payment actually went out")}</span> }]} />}
        {vista === "ok" && <Tabela linhas={r.conciliados} colunas={[
          { t: T("Data", "Date"), f: (e) => data(e.data) }, { t: T("Extrato", "Statement"), f: (e) => e.descricao }, { t: T("Valor", "Amount"), n: 1, f: (e) => brl(e.valor) }, { t: T("Lançamento", "Entry"), f: (e) => e.conciliado_com }]} />}
      </Bloco>
      {!podeGravar && <p className="nota">{T("No modo visitante (ou no perfil Auditoria) a conciliação é simulada nesta tela e nada é gravado. Você pode baixar o extrato de exemplo, editar e enviar de volta para testar.", "In guest mode (or the Audit role) reconciliation is simulated on this screen and nothing is saved. Download the sample statement, edit it and upload it to test.")}</p>}
    </>
  );
}

/* =========================================================
   Auditoria e perfis de acesso
   ========================================================= */
const EQUIPE_DEMO = [["Ana Ribeiro", "Diretoria"], ["Bruno Costa", "Gestor"], ["Carla Mendes", "Analista"], ["Diego Alves", "Auditoria"]];
const PERMISSOES = () => [
  [T("Ver painéis e relatórios", "View dashboards and reports"), [1, 1, 1, 1]], [T("Importar dados e conciliar", "Import data and reconcile"), [1, 1, 1, 0]],
  [T("Criar solicitações de pagamento", "Create payment requests"), [1, 1, 1, 0]], [T("Aprovar até R$ 100 mil", "Approve up to R$ 100K"), [0, 1, 1, 0]],
  [T("Aprovar acima de R$ 100 mil", "Approve above R$ 100K"), [0, 0, 1, 0]], [T("Gerenciar perfis de acesso", "Manage access roles"), [0, 0, 1, 0]],
];
function Auditoria({ d, logado }) {
  const [f, setF] = useState({ usuario: "", acao: "", tabela: "" });
  const lista = d.aud.filter((a) => (!f.usuario || a.usuario === f.usuario) && (!f.acao || a.acao === f.acao) && (!f.tabela || a.tabela === f.tabela));
  const equipe = logado && d.perfis.length ? d.perfis.map((p) => [p.nome, p.papel]) : EQUIPE_DEMO;
  const hora = (q) => { const x = new Date(q); return Number.isNaN(+x) ? q : `${data(x.toISOString().slice(0, 10))} ${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`; };
  return (
    <>
      <div className="kpis">
        <Kpi titulo={T("Eventos registrados", "Logged events")} valor={d.aud.length} formato={(v) => num(v)} />
        <Kpi titulo={T("Pessoas que alteraram dados", "People who changed data")} valor={new Set(d.aud.map((a) => a.usuario)).size} formato={(v) => num(v)} />
        <Kpi titulo={T("Aprovações e reprovações", "Approvals and rejections")} valor={d.aud.filter((a) => ["Aprovação", "Reprovação"].includes(a.acao) || (a.tabela === "solicitacoes_pagamento" && a.acao === "Alteração")).length} formato={(v) => num(v)} />
        <Kpi titulo={T("Alterações em lançamentos", "Changes to entries")} valor={d.aud.filter((a) => a.acao === "Alteração").length} formato={(v) => num(v)} />
      </div>
      <div className="aprov-grade">
        <Bloco titulo={T("Trilha de auditoria", "Audit trail")} nota={T("Toda inclusão, alteração ou exclusão é registrada pelo próprio banco de dados, com quem fez e quando. Ninguém consegue apagar o registro.", "Every insert, update or delete is logged by the database itself, with who and when. Nobody can erase the log.")}>
          <div className="filtros">
            <Filtro rotulo={T("Pessoa", "Person")} valor={f.usuario} opcoes={opc(d.aud, (a) => a.usuario)} onChange={(v) => setF({ ...f, usuario: v })} />
            <Filtro rotulo={T("Ação", "Action")} valor={f.acao} opcoes={opc(d.aud, (a) => a.acao)} onChange={(v) => setF({ ...f, acao: v })} />
            <Filtro rotulo={T("Tabela", "Table")} valor={f.tabela} opcoes={opc(d.aud, (a) => a.tabela)} onChange={(v) => setF({ ...f, tabela: v })} />
          </div>
          <ul className="trilha">{lista.slice(0, 60).map((a) => (
            <li key={a.id}><span className={"trilha-ponto t-" + (a.acao || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")} />
              <div><p><b>{a.usuario}</b> · {a.acao} {T("em", "in")} <code>{a.tabela}</code>{a.registro && a.registro !== "-" ? <> · {a.registro}</> : null}</p><span>{hora(a.quando)}{a.detalhe ? ` · ${a.detalhe}` : ""}</span></div></li>
          ))}</ul>
          {lista.length > 60 && <p className="nota">{T(`Mostrando os 60 eventos mais recentes de ${lista.length}.`, `Showing the latest 60 of ${lista.length} events.`)}</p>}
        </Bloco>
        <Bloco titulo={T("Perfis de acesso", "Access roles")} nota={logado ? T("Quem tem acesso ao sistema", "Who can access the system") : T("Equipe fictícia, para demonstração", "Fictional team, for demonstration")}>
          <ul className="equipe">{equipe.map(([n, p]) => <li key={n}><span className="avatar">{n.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span><div><b>{n}</b><span>{tr(p)}</span></div></li>)}</ul>
          <div className="tabela"><table className="matriz">
            <thead><tr><th />{PAPEIS.map((p) => <th key={p}>{tr(p)}</th>)}</tr></thead>
            <tbody>{PERMISSOES().map(([n, v]) => <tr key={n}><td>{n}</td>{v.map((x, i) => <td key={i} className={x ? "sim" : "nao"}>{x ? "✓" : "—"}</td>)}</tr>)}</tbody>
          </table></div>
          <p className="nota">{T("As regras valem no banco de dados, não só na tela: um Gestor que tentar aprovar acima de R$ 100 mil tem a gravação recusada.", "Rules are enforced by the database, not just the screen: a Manager trying to approve above R$ 100K is refused.")}</p>
        </Bloco>
      </div>
    </>
  );
}

/* =========================================================
   Central de alertas (sino) e e-mail diário de exemplo
   ========================================================= */
const CAIXA_MINIMO = 500000;
function calcAlertas(d, m) {
  const a = [];
  const rp = m.runway.Pessimista;
  if (rp.mes) a.push({ n: "alto", ab: "caixa", t: T(`Caixa negativo em ${mesNome(rp.mes)} no pior cenário`, `Cash turns negative in ${mesNome(rp.mes)} in the worst case`), x: T("Veja o plano de ação no simulador.", "See the action plan in the simulator.") });
  const minBase = menorDe(m.cen("Base"));
  if (minBase && minBase.saldo < CAIXA_MINIMO) a.push({ n: "medio", ab: "caixa", t: T(`Caixa abaixo do mínimo de ${curto(CAIXA_MINIMO)} em ${mesNome(minBase.mes)}`, `Cash below the ${curto(CAIXA_MINIMO)} floor in ${mesNome(minBase.mes)}`), x: T("Cenário base.", "Base case.") });
  const venc = d.ct.filter((c) => c.status === "Ativo" && !c.renovacao_automatica && c.fim <= "2027-01-31");
  if (venc.length) a.push({ n: "alto", ab: "contratos", t: T(`${venc.length} contratos vencem em até 60 dias sem renovação automática`, `${venc.length} contracts expire within 60 days without auto-renewal`), x: T(`${curto(soma(venc, (c) => c.valor_mensal))} por mês em risco: ${venc.map((c) => c.cliente).join(", ")}.`, `${curto(soma(venc, (c) => c.valor_mensal))}/month at risk: ${venc.map((c) => c.cliente).join(", ")}.`) });
  const novos = d.rec.filter((r) => r.data_entrada_cobranca >= "2026-11-01" && !["Recuperado", "Perda"].includes(r.status));
  if (novos.length) a.push({ n: "medio", ab: "inad", t: T(novos.length === 1 ? "1 título entrou em cobrança em novembro" : `${novos.length} títulos entraram em cobrança em novembro`, `${novos.length} invoice${novos.length === 1 ? "" : "s"} went to collection in November`), x: curto(soma(novos, (r) => r.valor_original)) });
  const venP = d.cp.filter((p) => p.status === "Vencido");
  if (venP.length) a.push({ n: "alto", ab: "pagar", t: T(venP.length === 1 ? "1 conta a pagar vencida" : `${venP.length} contas a pagar vencidas`, `${venP.length} overdue bill${venP.length === 1 ? "" : "s"}`), x: venP.map((p) => `${p.fornecedor}, ${curto(p.valor)}`).join("; ") });
  const orc = resumoOrcamento(d, ["2026-11"]);
  const est = orc.linhas.filter((x) => x.pct > 1.05);
  if (est.length) a.push({ n: "medio", ab: "orc", t: T(est.length === 1 ? `${tr(est[0].centro)} gastou ${pct(est[0].pct - 1, 0)} acima do orçado em novembro` : `${est.length} centros de custo gastaram mais de 5% acima do orçado em novembro`, est.length === 1 ? `${tr(est[0].centro)} spent ${pct(est[0].pct - 1, 0)} over budget in November` : `${est.length} cost centers spent over 5% above budget in November`),
    x: est.map((x) => `${tr(x.centro)} ${pct(x.pct - 1, 0)}`).join(", ") });
  const parados = d.sol.filter((s) => s.status === "Aguardando aprovação" && dias(s.data_solicitacao, "2026-12-01") > 3);
  if (parados.length) a.push({ n: "medio", ab: "aprov", t: T(`${parados.length} pagamentos aguardam aprovação há mais de 3 dias`, `${parados.length} payments awaiting approval for over 3 days`), x: curto(soma(parados, (s) => s.valor)) });
  const cc = conciliar(d, d.extrato);
  if (cc.soBanco.length + cc.soSistema.length) a.push({ n: "info", ab: "conc", t: T(`${cc.soBanco.length + cc.soSistema.length} divergências na conciliação bancária`, `${cc.soBanco.length + cc.soSistema.length} bank reconciliation mismatches`), x: T(`${cc.sugestoes.length} sugestões prontas para conciliar.`, `${cc.sugestoes.length} matches ready to reconcile.`) });
  const ordem = { alto: 0, medio: 1, info: 2 };
  return a.sort((x, y) => ordem[x.n] - ordem[y.n]);
}
function Alertas({ d, m, ir }) {
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState(false);
  const lista = useMemo(() => calcAlertas(d, m), [d, m]);
  const altos = lista.filter((x) => x.n === "alto").length;
  useEffect(() => { if (!aberto) return; const esc = (e) => e.key === "Escape" && setAberto(false); window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc); }, [aberto]);
  return (
    <>
      <button className="sino" onClick={() => { setAberto(true); setEmail(false); }} aria-label={T(`${lista.length} alertas`, `${lista.length} alerts`)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" /></svg>
        {lista.length > 0 && <span className={"sino-n" + (altos ? " alto" : "")}>{lista.length}</span>}
      </button>
      {aberto && (
        <div className="gaveta-fundo" onClick={() => setAberto(false)}>
          <aside className="gaveta" role="dialog" aria-modal="true" aria-label={T("Central de alertas", "Alert center")} onClick={(e) => e.stopPropagation()}>
            <div className="gaveta-cab">
              <div><h2>{email ? T("E-mail diário de exemplo", "Sample daily email") : T("Central de alertas", "Alert center")}</h2>
                <p className="suave">{email ? T("Como o resumo chegaria às 8h. O envio automático depende de um serviço de e-mail.", "How the 8 a.m. digest would arrive. Automatic sending needs an email service.") : T(`${lista.length} pontos de atenção hoje`, `${lista.length} items need attention today`)}</p></div>
              <button className="fechar" onClick={() => setAberto(false)} aria-label={T("Fechar", "Close")}>×</button>
            </div>
            {!email ? (
              <>
                <ul className="alertas">{lista.map((x, i) => (
                  <li key={i} className={"al-" + x.n}>
                    <IconeAnimado tipo={x.n === "alto" ? "alerta" : "relogio"} tam={26} />
                    <div><p>{x.t}</p><span>{x.x}</span></div>
                    <button className="btn-linha" onClick={() => { setAberto(false); ir(x.ab === "orc" ? "orc" : x.ab === "aprov" ? "aprov" : x.ab === "conc" ? "conc" : x.ab); }}>{T("Ver", "View")}</button>
                  </li>
                ))}</ul>
                <button className="btn-ouro" style={{ marginTop: 18 }} onClick={() => setEmail(true)}>{T("Ver o e-mail diário de exemplo", "See the sample daily email")}</button>
              </>
            ) : (
              <div className="email">
                <div className="email-meta"><p><b>{T("De", "From")}:</b> alertas@getit.com</p><p><b>{T("Assunto", "Subject")}:</b> {T(`Get IT | ${lista.length} pontos de atenção hoje`, `Get IT | ${lista.length} items need attention today`)}</p></div>
                <div className="email-corpo">
                  <img src={logoClaro} alt="Get IT" height="30" />
                  <p>{T("Bom dia! Este é o resumo financeiro de hoje.", "Good morning! Here is today's financial summary.")}</p>
                  <div className="email-kpis"><div><span>{T("Caixa", "Cash")}</span><b>{curto(m.caixa)}</b></div><div><span>{T("A receber", "Receivables")}</span><b>{curto(m.aReceber)}</b></div><div><span>Runway</span><b>{m.runway.Pessimista.mes ? `${m.runway.Pessimista.meses} ${T("meses", "months")}` : "7+"}</b></div></div>
                  <ol>{lista.map((x, i) => <li key={i}><b>{x.t}.</b> {x.x}</li>)}</ol>
                  <p className="suave">{T("Abra o painel para ver os detalhes. Você recebe este e-mail porque é da Diretoria.", "Open the dashboard for details. You receive this email because you are on the Board.")}</p>
                </div>
                <button className="btn-linha" onClick={() => setEmail(false)}>{T("Voltar aos alertas", "Back to alerts")}</button>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

/* =========================================================
   Exportar para Excel (planilha formatada, carregada só no clique)
   ========================================================= */
const dt = (s) => { if (!s) return null; const [a, mm, dd] = s.split("-").map(Number); return new Date(Date.UTC(a, mm - 1, dd)); };
async function exportarExcel(d, m) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Fernanda Gasparete"; wb.company = "Get IT (fictícia)"; wb.description = "© 2026 Fernanda Gasparete. Todos os direitos reservados."; wb.created = new Date();
  const PRETO = "FF1C1B19", OURO = "FFB08A4A", CREME = "FFF6F4EF";
  const FMT = { money: '"R$" #,##0.00;[Red]-"R$" #,##0.00', date: LANG === "en" ? "mm/dd/yyyy" : "dd/mm/yyyy", pct: "0.0%", int: "#,##0", dias: '0 "' + T("dias", "days") + '"' };
  const aba = (nome, colunas, linhas) => {
    const ws = wb.addWorksheet(nome, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = colunas.map((c) => ({ header: c.h, key: c.k, width: c.w || 16, style: c.f ? { numFmt: FMT[c.f] } : {} }));
    linhas.forEach((l) => ws.addRow(l));
    const cab = ws.getRow(1);
    cab.height = 22;
    cab.eachCell((cel) => { cel.font = { bold: true, color: { argb: "FFFFFFFF" } }; cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PRETO } }; cel.alignment = { vertical: "middle" }; });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };
    return ws;
  };

  /* 1. Resumo */
  const r = wb.addWorksheet(T("Resumo", "Summary"), { views: [{ showGridLines: false }] });
  r.columns = [{ width: 46 }, { width: 24 }, { width: 40 }];
  r.addRow([T("Get IT | Relatório financeiro", "Get IT | Financial report")]).font = { bold: true, size: 16, color: { argb: PRETO } };
  r.addRow([T("Posição de 01/12/2026. Empresa e dados fictícios, projeto de portfólio.", "As of 12/01/2026. Fictional company and data, portfolio project.")]).font = { italic: true, color: { argb: "FF8A8378" } };
  r.addRow([]);
  const sec = (t) => { const row = r.addRow([t]); row.font = { bold: true, color: { argb: "FFFFFFFF" } }; [1, 2, 3].forEach((i) => (row.getCell(i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: PRETO } })); };
  const lin = (a, v, f, nota = "") => { const row = r.addRow([a, v, nota]); if (f) row.getCell(2).numFmt = FMT[f]; row.getCell(3).font = { color: { argb: "FF8A8378" } }; };
  const rp = m.runway.Pessimista;
  sec(T("Posição de caixa", "Cash position"));
  lin(T("Saldo em caixa (30/11/2026)", "Cash balance (11/30/2026)"), m.caixa, "money");
  lin(T("A receber em aberto", "Open receivables"), m.aReceber, "money", T(`${m.abertoR.length} faturas`, `${m.abertoR.length} invoices`));
  lin(T("A pagar nos próximos 90 dias", "Payables due in 90 days"), m.aPagar, "money");
  lin(T("Em cobrança (inadimplência)", "In collection (overdue)"), m.emCobranca, "money");
  sec("Runway");
  ["Otimista", "Base", "Pessimista"].forEach((c) => { const x = m.runway[c]; lin(tr(c), x.mes ? `${x.meses} ${T("meses", "months")}` : T("Mais de 7 meses", "7+ months"), null, x.mes ? T(`caixa negativo em ${mesNome(x.mes)}`, `cash negative in ${mesNome(x.mes)}`) : ""); });
  lin(T("Cobertura de despesas com o caixa atual", "Spending covered by current cash"), m.cobertura, null, T("meses, sem nenhuma entrada", "months, with zero inflows"));
  r.lastRow.getCell(2).numFmt = "0.0";
  sec(T("Indicadores do CFO (set a nov/26)", "CFO metrics (Sep to Nov 2026)"));
  lin(T("Prazo médio de recebimento", "Days sales outstanding"), Math.round(m.ind.pmr[0]), "dias");
  lin(T("Prazo médio de pagamento", "Days payable outstanding"), Math.round(m.ind.pmp[0]), "dias");
  lin(T("Ciclo de caixa", "Cash conversion gap"), Math.round(m.ind.ciclo[0]), "dias");
  lin(T("Margem operacional", "Operating margin"), m.ind.margem[0], "pct");
  lin(T("Concentração nos 5 maiores clientes (2026)", "Top 5 client concentration (2026)"), m.top5, "pct");
  sec(T("Plano de ação (pior cenário)", "Action plan (worst case)"));
  const pess = simular(d, m, "Pessimista", NEUTRO("Pessimista")), mc = mesCritico(pess);
  ACOES.forEach((a, i) => { lin(`${i + 1}. ${a.titulo()}`, ganho(simular(d, m, "Pessimista", paramsDaAcao("Pessimista", a)), pess, mc), "money", T(`efeito no caixa de ${mesNome(mc)}`, `effect on ${mesNome(mc)} cash`)); });
  lin(T("Plano completo", "Full plan"), ganho(simular(d, m, "Pessimista", planoCompleto("Pessimista")), pess, mc), "money", T(`efeito no caixa de ${mesNome(mc)}`, `effect on ${mesNome(mc)} cash`));
  r.getColumn(1).alignment = { wrapText: true, vertical: "top" };

  /* 1b. DRE mensal */
  const dm = dreCalc(d, MESES_2026);
  const wsD = wb.addWorksheet(T("DRE", "Income statement"), { views: [{ state: "frozen", xSplit: 1, ySplit: 1 }] });
  wsD.columns = [{ header: T("Conta", "Line"), width: 34 }, ...dm.porMes.map((x) => ({ header: mesNome(x.mes), width: 14, style: { numFmt: FMT.money } })), { header: T("Total 2026", "2026 total"), width: 16, style: { numFmt: FMT.money } }];
  [[T("Receita bruta", "Gross revenue"), "rb", 1], [T("(-) Deduções (ISS, PIS/COFINS)", "(-) Sales taxes"), "ded", -1], [T("Receita líquida", "Net revenue"), "rl", 1], [T("(-) Custo dos serviços", "(-) Cost of services"), "custo", -1],
   [T("Lucro bruto", "Gross profit"), "lucroBruto", 1], [T("(-) Despesas operacionais", "(-) Operating expenses"), "desp", -1], ["EBITDA", "ebitda", 1], [T("(-) Depreciação", "(-) Depreciation"), "dep", -1],
   ["EBIT", "ebit", 1], [T("(-) Resultado financeiro", "(-) Financial result"), "fin", -1], [T("Lucro antes dos impostos", "Profit before tax"), "lair", 1], [T("(-) IRPJ e CSLL", "(-) Income taxes"), "ir", -1], [T("Lucro líquido", "Net profit"), "ll", 1]]
    .forEach(([n, k, sg]) => { const row = wsD.addRow([n, ...dm.porMes.map((x) => x[k] * sg), dm.tot[k] * sg]); if (["rl", "lucroBruto", "ebitda", "ebit", "lair", "ll"].includes(k)) row.font = { bold: true }; });
  wsD.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PRETO } }; });

  /* 1d. Orçamento */
  const ro = resumoOrcamento(d);
  aba(T("Orçamento", "Budget"), [{ h: T("Centro de custo", "Cost center"), k: "c", w: 18 }, { h: T("Mês", "Month"), k: "m", w: 10 }, { h: T("Orçado", "Budget"), k: "o", f: "money", w: 16 },
    { h: T("Realizado", "Actual"), k: "r", f: "money", w: 16 }, { h: T("Desvio", "Variance"), k: "dv", f: "money", w: 16 }, { h: "%", k: "p", f: "pct", w: 9 }],
    CENTROS_TODOS.flatMap((c) => MESES_2026.map((mm) => { const o = ro.orc[c]?.[mm] || 0, rr = ro.real[c]?.[mm] || 0; return { c: tr(c), m: mesNome(mm), o, r: rr, dv: rr - o, p: o ? rr / o - 1 : 0 }; })));

  /* 1c. Contratos */
  aba(T("Contratos", "Contracts"), [
    { h: "ID", k: "id", w: 9 }, { h: T("Cliente", "Client"), k: "cli", w: 32 }, { h: T("Serviço", "Service"), k: "srv", w: 24 }, { h: T("Início", "Start"), k: "ini", f: "date", w: 12 },
    { h: T("Fim", "End"), k: "fim", f: "date", w: 12 }, { h: T("Valor mensal", "Monthly value"), k: "val", f: "money", w: 16 }, { h: T("Renovação automática", "Auto-renewal"), k: "ren", w: 12 },
    { h: "Status", k: "st", w: 12 }, { h: T("Encerramento", "Ended on"), k: "enc", f: "date", w: 13 }, { h: T("Motivo", "Reason"), k: "mot", w: 28 },
  ], [...d.ct].sort((a, b) => a.fim.localeCompare(b.fim)).map((c) => ({ id: c.id, cli: c.cliente, srv: tr(c.servico), ini: dt(c.inicio), fim: dt(c.fim), val: Number(c.valor_mensal),
    ren: c.renovacao_automatica ? T("Sim", "Yes") : T("Não", "No"), st: tr(c.status), enc: dt(c.data_encerramento), mot: c.motivo_encerramento ? tr(c.motivo_encerramento) : "" })));

  /* 2. Fluxo de caixa */
  const fl = [...d.fluxo].sort((a, b) => a.mes.localeCompare(b.mes) || a.cenario.localeCompare(b.cenario));
  aba(T("Fluxo de caixa", "Cash flow"), [
    { h: T("Mês", "Month"), k: "mes", w: 10 }, { h: T("Tipo", "Type"), k: "tipo", w: 12 }, { h: T("Cenário", "Scenario"), k: "cen", w: 14 },
    { h: T("Saldo inicial", "Opening"), k: "ini", f: "money", w: 18 }, { h: T("Entradas", "Inflows"), k: "ent", f: "money", w: 18 },
    { h: T("Saídas", "Outflows"), k: "sai", f: "money", w: 18 }, { h: T("Saldo final", "Closing"), k: "fim", f: "money", w: 18 },
  ], fl.map((f) => ({ mes: mesNome(f.mes), tipo: f.tipo === "Realizado" ? T("Realizado", "Actual") : T("Previsto", "Forecast"), cen: tr(f.cenario),
    ini: Number(f.saldo_inicial), ent: Number(f.entradas), sai: Number(f.saidas), fim: Number(f.saldo_final) })));

  /* 3. Contas a receber */
  aba(T("Contas a receber", "Receivables"), [
    { h: "NF", k: "nf", w: 9 }, { h: T("Cliente", "Client"), k: "cli", w: 32 }, { h: T("Segmento", "Industry"), k: "seg", w: 16 }, { h: T("Serviço", "Service"), k: "srv", w: 24 },
    { h: T("Competência", "Accrual month"), k: "comp", w: 13 }, { h: T("Emissão", "Issued"), k: "emi", f: "date", w: 12 }, { h: T("Vencimento", "Due date"), k: "venc", f: "date", w: 12 },
    { h: T("Valor", "Amount"), k: "val", f: "money", w: 16 }, { h: T("Recebimento", "Collected on"), k: "rec", f: "date", w: 13 }, { h: T("Valor recebido", "Collected"), k: "vrec", f: "money", w: 16 },
    { h: T("Dias de atraso", "Days late"), k: "atr", f: "int", w: 12 }, { h: "Status", k: "st", w: 20 },
  ], [...d.cr].sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento)).map((x) => ({ nf: x.nf, cli: x.cliente, seg: tr(x.segmento), srv: tr(x.servico), comp: mesNome(x.competencia),
    emi: dt(x.data_emissao), venc: dt(x.data_vencimento), val: Number(x.valor), rec: dt(x.data_recebimento), vrec: Number(x.valor_recebido), atr: x.dias_atraso, st: tr(x.status) })));

  /* 4. Contas a pagar */
  aba(T("Contas a pagar", "Payables"), [
    { h: "PO", k: "po", w: 11 }, { h: "NF", k: "nf", w: 9 }, { h: T("Fornecedor", "Supplier"), k: "forn", w: 32 }, { h: T("Categoria", "Category"), k: "cat", w: 22 },
    { h: T("Centro de custo", "Cost center"), k: "cc", w: 16 }, { h: T("Competência", "Accrual month"), k: "comp", w: 13 }, { h: T("Vencimento", "Due date"), k: "venc", f: "date", w: 12 },
    { h: T("Valor", "Amount"), k: "val", f: "money", w: 16 }, { h: T("Pagamento", "Paid on"), k: "pag", f: "date", w: 12 }, { h: "Status", k: "st", w: 16 },
    { h: T("Tipo", "Type"), k: "tp", w: 10 }, { h: T("Parcela", "Installment"), k: "parc", w: 10 },
  ], [...d.cp].sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento)).map((x) => ({ po: x.po, nf: x.nf, forn: x.fornecedor, cat: tr(x.categoria), cc: tr(x.centro_custo),
    comp: mesNome(x.competencia), venc: dt(x.data_vencimento), val: Number(x.valor), pag: dt(x.data_pagamento), st: tr(x.status), tp: tr(x.tipo_despesa || ""), parc: x.parcelas_total ? `${x.parcela_atual}/${x.parcelas_total}` : "" })));

  /* 5. Fila de cobrança */
  aba(T("Fila de cobrança", "Collection queue"), [
    { h: T("Prioridade", "Priority"), k: "p", w: 10 }, { h: T("Cliente", "Client"), k: "cli", w: 32 }, { h: T("Nota de risco", "Risk grade"), k: "nota", w: 12 },
    { h: T("Títulos vencidos", "Overdue invoices"), k: "tit", f: "int", w: 15 }, { h: T("Valor vencido", "Overdue amount"), k: "ab", f: "money", w: 17 },
    { h: T("Maior atraso", "Max days late"), k: "mx", f: "dias", w: 13 }, { h: T("Chance de pagamento", "Payment odds"), k: "pr", f: "pct", w: 16 },
    { h: T("Deve voltar ao caixa", "Expected back"), k: "esp", f: "money", w: 18 }, { h: T("Próximo passo", "Next step"), k: "ac", w: 22 },
  ], filaCobranca(d).map((x, i) => ({ p: i + 1, cli: x.cliente, nota: x.nota, tit: x.titulos, ab: x.emAberto, mx: x.maior, pr: PROB[x.nota], esp: x.esperado, ac: x.acao })));

  /* 6. Recuperação de crédito */
  aba(T("Recuperação", "Recovery"), [
    { h: T("Cliente", "Client"), k: "cli", w: 32 }, { h: "NF", k: "nf", w: 9 }, { h: T("Entrada em cobrança", "Sent to collection"), k: "ent", f: "date", w: 16 },
    { h: T("Etapa", "Stage"), k: "et", w: 20 }, { h: T("Valor original", "Original amount"), k: "orig", f: "money", w: 16 },
    { h: T("Valor negociado", "Negotiated"), k: "neg", f: "money", w: 16 }, { h: T("Recuperado", "Recovered"), k: "rec", f: "money", w: 16 }, { h: "Status", k: "st", w: 22 },
  ], [...d.rec].sort((a, b) => b.data_entrada_cobranca.localeCompare(a.data_entrada_cobranca)).map((x) => ({ cli: x.cliente, nf: d.crPorId[x.conta_receber_id]?.nf, ent: dt(x.data_entrada_cobranca),
    et: tr(x.etapa), orig: Number(x.valor_original), neg: Number(x.valor_negociado), rec: Number(x.valor_recuperado), st: tr(x.status) })));

  wb.eachSheet((ws) => { ws.properties.tabColor = { argb: ws.name === T("Resumo", "Summary") ? OURO : PRETO }; });
  r.getRow(1).height = 26;
  r.eachRow((row) => row.eachCell((c) => { if (!c.fill) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREME } }; }));

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url; a.download = T("GetIT_relatorio_financeiro.xlsx", "GetIT_financial_report.xlsx");
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function BotaoExcel({ d, m, classe = "btn-relatorio" }) {
  const [estado, setEstado] = useState("");
  const clicar = async () => {
    setEstado("gerando");
    try { await exportarExcel(d, m); setEstado("pronto"); setTimeout(() => setEstado(""), 2500); }
    catch (e) { console.error(e); setEstado("erro"); setTimeout(() => setEstado(""), 4000); }
  };
  return (
    <button className={classe} onClick={clicar} disabled={!d || estado === "gerando"}>
      <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M4 4h16v16H4zM4 9h16M4 15h16M10 4v16" /></svg>
      {estado === "gerando" ? T("Gerando planilha...", "Building spreadsheet...") : estado === "pronto" ? T("Planilha baixada", "Spreadsheet downloaded") : estado === "erro" ? T("Não foi possível gerar. Tente de novo.", "Couldn't build it. Try again.") : T("Exportar para Excel", "Export to Excel")}
    </button>
  );
}

/* =========================================================
   Relatório para o conselho (2 páginas, imprime em PDF)
   ========================================================= */
function Relatorio({ d, m, onVoltar }) {
  const fila = filaCobranca(d).slice(0, 5);
  const pess = simular(d, m, "Pessimista", NEUTRO("Pessimista"));
  const plano = simular(d, m, "Pessimista", planoCompleto("Pessimista"));
  const graf = pess.map((x, i) => ({ nome: x.nome, [T("Pior cenário", "Worst case")]: x.saldo, [T("Com o plano", "With the plan")]: plano[i].saldo, Base: m.cen("Base")[i]?.saldo }));
  const rp = m.runway.Pessimista;
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  return (
    <div className="rel-fundo">
      <div className="rel-barra no-print">
        <button className="btn-linha" onClick={onVoltar}>{T("Voltar ao painel", "Back to dashboard")}</button>
        <BotaoExcel d={d} m={m} classe="btn-linha" />
        <button className="btn-ouro pequeno" onClick={() => window.print()}>{T("Salvar em PDF", "Save as PDF")}</button>
      </div>
      <article className="rel-pagina">
        <header className="rel-cab"><img src={logoClaro} alt="Get IT" height="34" /><div><h1>{T("Relatório executivo", "Executive report")}</h1><p>{T("Posição de 01/12/2026, dados fictícios", "As of 12/01/2026, fictional data")}</p></div></header>
        <section className="rel-sec">
          <h2>{T("Em uma frase", "In one sentence")}</h2>
          <p className="rel-frase">{rp.mes
            ? T(`A Get IT tem ${curto(m.caixa)} em caixa e fica sem dinheiro em ${mesNome(rp.mes)} no pior cenário. Com o plano de ação abaixo, o caixa termina junho de 2027 em ${curto(plano.at(-1).saldo)}.`,
              `Get IT holds ${curto(m.caixa)} in cash and runs out in ${mesNome(rp.mes)} in the worst case. With the action plan below, cash ends June 2027 at ${curto(plano.at(-1).saldo)}.`)
            : T(`A Get IT tem ${curto(m.caixa)} em caixa e não fica negativa em nenhum cenário.`, `Get IT holds ${curto(m.caixa)} in cash and stays positive in every scenario.`)}</p>
        </section>
        <section className="rel-kpis">
          {[[T("Caixa hoje", "Cash today"), curto(m.caixa)], [T("A receber", "Receivables"), curto(m.aReceber)], [T("A pagar em 90 dias", "Payables, 90 days"), curto(m.aPagar)],
            [T("Em cobrança", "In collection"), curto(m.emCobranca)], [T("Runway no pior cenário", "Worst-case runway"), rp.mes ? `${rp.meses} ${T("meses", "months")}` : "7+"]].map(([t, v]) => <div key={t}><span>{t}</span><b>{v}</b></div>)}
        </section>
        <section className="rel-sec">
          <h2>{T("Caixa projetado até junho de 2027", "Projected cash to June 2027")}</h2>
          <LineChart width={700} height={240} data={graf} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} /><XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <ReferenceLine y={0} stroke={C.coral} strokeDasharray="3 5" />
            <Line dataKey="Base" stroke={C.escuro} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey={T("Pior cenário", "Worst case")} stroke={C.coral} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line dataKey={T("Com o plano", "With the plan")} stroke={C.ouro} strokeWidth={3} dot={{ r: 3, fill: C.ouro }} isAnimationActive={false} />
          </LineChart>
          <Legenda itens={[["Base", C.escuro], [T("Pior cenário", "Worst case"), C.coral], [T("Pior cenário com o plano de ação", "Worst case with the action plan"), C.ouro]]} />
        </section>
      </article>
      <article className="rel-pagina">
        <section className="rel-sec">
          <h2>{T("Plano de ação", "Action plan")}</h2>
          <ol className="rel-lista">{ACOES.map((a) => <li key={a.id}><b>{a.titulo()}</b><span>{a.texto()} {T(`Efeito no caixa de ${mesNome(mesCritico(pess))}:`, `Effect on ${mesNome(mesCritico(pess))} cash:`)} {comSinal(ganho(simular(d, m, "Pessimista", paramsDaAcao("Pessimista", a)), pess, mesCritico(pess)))}.</span></li>)}</ol>
        </section>
        <section className="rel-sec">
          <h2>{T("Indicadores do CFO", "CFO metrics")}</h2>
          <table className="rel-tab"><tbody>
            <tr><td>{T("Prazo médio de recebimento", "Days sales outstanding")}</td><td>{num(m.ind.pmr[0])} {T("dias", "days")}</td></tr>
            <tr><td>{T("Prazo médio de pagamento", "Days payable outstanding")}</td><td>{num(m.ind.pmp[0])} {T("dias", "days")}</td></tr>
            <tr><td>{T("Ciclo de caixa", "Cash conversion gap")}</td><td>{num(m.ind.ciclo[0])} {T("dias", "days")}</td></tr>
            <tr><td>{T("Margem operacional (set a nov/26)", "Operating margin (Sep to Nov 2026)")}</td><td>{pct(m.ind.margem[0])}</td></tr>
            <tr><td>{T("Concentração nos 5 maiores clientes", "Top 5 client concentration")}</td><td>{pct(m.top5, 0)}</td></tr>
          </tbody></table>
        </section>
        <section className="rel-sec">
          <h2>{T("Prioridades de cobrança", "Collection priorities")}</h2>
          <table className="rel-tab"><thead><tr><th>{T("Cliente", "Client")}</th><th>{T("Nota", "Grade")}</th><th>{T("Vencido", "Overdue")}</th><th>{T("Deve voltar", "Expected back")}</th></tr></thead>
            <tbody>{fila.map((x) => <tr key={x.id}><td>{x.cliente}</td><td>{x.nota}</td><td>{curto(x.emAberto)}</td><td>{curto(x.esperado)}</td></tr>)}</tbody></table>
        </section>
        <p className="rel-rodape">© 2026 Fernanda Gasparete. {T("Todos os direitos reservados. Get IT é uma empresa fictícia.", "All rights reserved. Get IT is a fictional company.")}</p>
      </article>
    </div>
  );
}
