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
  const margem = (de, ate) => {
    const rec = soma(d.cr.filter((r) => janela(r.competencia, de, ate)), (r) => r.valor);
    const desp = soma(d.cp.filter((r) => janela(r.competencia, de, ate) && !r.descricao.startsWith("Renovação")), (r) => r.valor);
    return rec ? (rec - desp) / rec : 0;
  };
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
  const aPagar = soma(d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status)), (r) => r.valor);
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
};
const ABAS = () => [
  { id: "visao", nome: T("Visão geral", "Overview") }, { id: "sim", nome: T("Simulador", "Simulator") },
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
});
const ICONE_ABA = { visao: "barras", sim: "estavel", receber: "ok", pagar: "relogio", inad: "alerta", caixa: "sobe" };

function Painel({ lang, trocaLang, email, onEntrar }) {
  const [aba, setAba] = useState("visao");
  const [relatorio, setRelatorio] = useState(false);
  const [simIni, setSimIni] = useState(null);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    const t = ["clientes", "fornecedores", "contas_receber", "contas_pagar", "recuperacao_credito", "fluxo_caixa"];
    Promise.all(t.map((n) => supabase.from(n).select("*").limit(5000))).then((res) => {
      const f = res.find((r) => r.error);
      if (f) { setErro(f.error.message); return; }
      const [cli, forn, cr, cp, rec, fluxo] = res.map((r) => r.data);
      const nc = Object.fromEntries(cli.map((c) => [c.id, c.nome])), seg = Object.fromEntries(cli.map((c) => [c.id, c.segmento]));
      const nf = Object.fromEntries(forn.map((x) => [x.id, x.nome]));
      const crPorId = Object.fromEntries(cr.map((r) => [r.id, r]));
      setD({
        cli, forn, fluxo, crPorId,
        cr: cr.map((r) => ({ ...r, cliente: nc[r.cliente_id], segmento: seg[r.cliente_id] })),
        cp: cp.map((r) => ({ ...r, fornecedor: nf[r.fornecedor_id] })),
        rec: rec.map((r) => ({ ...r, cliente: nc[r.cliente_id] })),
      });
    });
  }, []);
  const m = useMemo(() => (d ? calcular(d) : null), [d]);
  const ir = (a, extra) => { setAba(a); if (extra) setSimIni(extra); window.scrollTo({ top: 0 }); };
  if (relatorio && d) return <Relatorio d={d} m={m} onVoltar={() => setRelatorio(false)} />;
  const [titulo, sub] = TITULOS()[aba];
  return (
    <div className="app">
      <aside className="lateral">
        <img src={logoEscuro} alt="Get IT" className="marca" />
        <nav aria-label={T("Seções", "Sections")}>
          {ABAS().map((a) => (
            <button key={a.id} className={a.id === aba ? "ativo" : ""} aria-current={a.id === aba ? "page" : undefined} onClick={() => ir(a.id)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor">{I[a.id]}</svg>
              <span>{a.nome}</span>
            </button>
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
          <div className="selo"><span className="ponto" />{T("Dados fictícios, posição de 01/12/2026", "Fictional data, as of 12/01/2026")}</div>
        </header>
        {erro && <div className="aviso-erro" role="alert">{T("Não foi possível ler os dados", "Couldn't load the data")} ({erro}). {T("Recarregue a página em alguns instantes.", "Reload the page in a moment.")}</div>}
        {!d && !erro && <div className="esqueleto"><div /><div /><div /></div>}
        {d && aba === "visao" && <Visao d={d} m={m} ir={ir} />}
        {d && aba === "sim" && <Simulador d={d} m={m} inicial={simIni} limpaInicial={() => setSimIni(null)} />}
        {d && aba === "receber" && <Receber d={d} />}
        {d && aba === "pagar" && <Pagar d={d} />}
        {d && aba === "inad" && <Inad d={d} />}
        {d && aba === "caixa" && <Caixa d={d} />}
        <footer className="rodape">{T("Get IT é uma empresa fictícia. Projeto de portfólio de Fernanda Gasparete, feito com React, Supabase e Vercel.", "Get IT is a fictional company. Portfolio project by Fernanda Gasparete, built with React, Supabase and Vercel.")}</footer>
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
    rp.mes ? { tipo: "alerta", txt: T(<>O risco está em janeiro: a renovação de licenças de R$ 640 mil faz o caixa <b>ficar negativo em {mesNome(rp.mes)}</b> no pior cenário.</>,
      <>The risk sits in January: the R$ 640K license renewal pushes cash <b>below zero in {mesNome(rp.mes)}</b> in the worst case.</>) } : null,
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
    { t: T("Margem operacional", "Operating margin"), v: pct(m.ind.margem[0]), s: <Seta atual={m.ind.margem[0]} antes={m.ind.margem[1]} melhorSobe fmt={(v) => `${num(v * 100, 1)} p.p.`} />, n: T("receita menos despesas", "revenue minus spending") },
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
      <Bloco>
        <Tabela linhas={linhas} colunas={[
          { t: "PO", f: (r) => r.po }, { t: "NF", f: (r) => r.nf }, { t: T("Fornecedor", "Supplier"), f: (r) => r.fornecedor }, { t: T("Categoria", "Category"), f: (r) => tr(r.categoria) },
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
          <p>{T(<>No cenário <b>pessimista</b> o caixa fica negativo a partir de <b>{mesNome(negativo.mes)}</b>. O que pesa é a renovação anual de licenças de R$ 640 mil em 15/01/2027, somada a uma queda de 10% na receita.</>,
            <>In the <b>pessimistic</b> case cash turns negative from <b>{mesNome(negativo.mes)}</b>. The driver is the R$ 640K annual license renewal on 01/15/2027, combined with a 10% revenue drop.</>)}</p>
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
        <p className="nota">{T("Premissas: otimista com receita 5% maior, recuperação de 50% do valor em cobrança e custos 2% menores. Base com recuperação de 30%. Pessimista com receita 10% menor, recuperação de 10% e custos 4% maiores. Crescimento de 1,2% ao mês em todos.",
          "Assumptions: optimistic has 5% more revenue, 50% recovery of overdue amounts and 2% lower costs. Base assumes 30% recovery. Pessimistic has 10% less revenue, 10% recovery and 4% higher costs. 1.2% monthly growth in all.")}</p>
      </Bloco>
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
  wb.creator = "Get IT"; wb.created = new Date();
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
  lin(T("A pagar em aberto", "Open payables"), m.aPagar, "money");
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
  ], [...d.cp].sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento)).map((x) => ({ po: x.po, nf: x.nf, forn: x.fornecedor, cat: tr(x.categoria), cc: tr(x.centro_custo),
    comp: mesNome(x.competencia), venc: dt(x.data_vencimento), val: Number(x.valor), pag: dt(x.data_pagamento), st: tr(x.status) })));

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
          {[[T("Caixa hoje", "Cash today"), curto(m.caixa)], [T("A receber", "Receivables"), curto(m.aReceber)], [T("A pagar", "Payables"), curto(m.aPagar)],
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
        <p className="rel-rodape">{T("Get IT é uma empresa fictícia. Relatório gerado pelo painel de portfólio de Fernanda Gasparete.", "Get IT is a fictional company. Report generated from Fernanda Gasparete's portfolio dashboard.")}</p>
      </article>
    </div>
  );
}
