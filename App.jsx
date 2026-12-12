import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, configurado } from "./supabase";
import logoEscuro from "./logo-escuro.svg";
import logoClaro from "./logo.svg";
import {
  ResponsiveContainer, ComposedChart, AreaChart, Area, Line, Bar, BarChart, XAxis, YAxis, Tooltip,
  CartesianGrid, ReferenceLine, ReferenceDot, Cell, Treemap, RadialBarChart, RadialBar, PolarAngleAxis,
} from "recharts";

/* ---------- paleta e formatação ---------- */
const C = {
  ouro: "#B08A4A", ouroClaro: "#D9BC86", escuro: "#1C1B19", cinza: "#8A8378", linha: "#ECE7DE",
  despesa: "#D6CFC3", verde: "#4E8F64", coral: "#D0603F", azul: "#5D7FA8",
};
const brl = (v) => (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const curto = (v) => {
  const a = Math.abs(v ?? 0);
  if (a >= 1e6) return `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e3) return `R$ ${(v / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return brl(v);
};
const pct = (v, d = 1) => `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: d })}%`;
const data = (d) => (d ? d.split("-").reverse().join("/") : "—");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mesNome = (m) => { const [a, mm] = m.split("-"); return `${MESES[+mm - 1]}/${a.slice(2)}`; };
const soma = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const aberto = (r) => Number(r.valor) - Number(r.valor_recebido || 0);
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

/* ---------- app ---------- */
export default function App() {
  const [sessao, setSessao] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [telaLogin, setTelaLogin] = useState(false);
  useEffect(() => {
    if (!configurado) { setCarregando(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); setCarregando(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSessao(s); if (s) setTelaLogin(false); });
    return () => sub.subscription.unsubscribe();
  }, []);
  if (!configurado) return <Tela texto="Configure VITE_SUPABASE_URL e VITE_SUPABASE_KEY na Vercel para carregar os dados." />;
  if (carregando) return <Tela texto="Abrindo o painel..." />;
  if (telaLogin && !sessao) return <Login onVoltar={() => setTelaLogin(false)} />;
  return <Painel email={sessao?.user?.email} onEntrar={() => setTelaLogin(true)} />;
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
    if (error) setErro("E-mail ou senha não conferem. Confira os dados e tente de novo.");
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
        <h1>Área restrita</h1>
        <p className="suave">Entre para acessar a gestão financeira completa.</p>
        <label>E-mail<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn-ouro" disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
        <button type="button" className="btn-texto" onClick={onVoltar}>Voltar ao painel</button>
      </form>
    </div>
  );
}

/* ---------- ícones simples ---------- */
const I = {
  visao: <path d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z" />,
  receber: <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" fill="none" strokeWidth="1.8" />,
  pagar: <path d="M12 21V9m0 0l-4 4m4-4l4 4M4 7V5a2 2 0 012-2h12a2 2 0 012 2v2" fill="none" strokeWidth="1.8" />,
  inad: <path d="M12 9v4m0 4h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" fill="none" strokeWidth="1.8" />,
  caixa: <path d="M3 17l5-5 4 4 8-9M14 7h6v6" fill="none" strokeWidth="1.8" />,
};
const ABAS = [
  { id: "visao", nome: "Visão geral" }, { id: "receber", nome: "Contas a receber" }, { id: "pagar", nome: "Contas a pagar" },
  { id: "inad", nome: "Inadimplência" }, { id: "caixa", nome: "Fluxo de caixa" },
];
const TITULOS = {
  visao: ["Visão geral", "Como está o caixa da Get IT hoje e para onde ele vai."],
  receber: ["Contas a receber", "Faturamento, recebimentos e o que ainda está em aberto."],
  pagar: ["Contas a pagar", "Para onde vai o dinheiro e o que vence nas próximas semanas."],
  inad: ["Inadimplência e recuperação", "Quanto está em cobrança, em que etapa e quanto já voltou."],
  caixa: ["Fluxo de caixa", "Saldo realizado e a projeção até junho de 2027 em três cenários."],
};

function Painel({ email, onEntrar }) {
  const [aba, setAba] = useState("visao");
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
  const [titulo, sub] = TITULOS[aba];
  return (
    <div className="app">
      <aside className="lateral">
        <img src={logoEscuro} alt="Get IT" className="marca" />
        <nav aria-label="Seções">
          {ABAS.map((a) => (
            <button key={a.id} className={a.id === aba ? "ativo" : ""} aria-current={a.id === aba ? "page" : undefined} onClick={() => setAba(a.id)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor">{I[a.id]}</svg>
              <span>{a.nome}</span>
            </button>
          ))}
        </nav>
        <div className="conta">
          {email ? <><p className="suave">Conectada como</p><p className="email">{email}</p><button className="btn-linha" onClick={() => supabase.auth.signOut()}>Sair</button></>
            : <><p className="suave">Você está no modo visitante, só leitura.</p><button className="btn-linha" onClick={onEntrar}>Entrar</button></>}
        </div>
      </aside>
      <main className="conteudo">
        <header className="topo">
          <div className="topo-titulo">
            <span className="topo-icone" key={aba}><IconeAnimado tipo={{ visao: "barras", receber: "ok", pagar: "relogio", inad: "alerta", caixa: "sobe" }[aba]} tam={30} /></span>
            <div><h1>{titulo}</h1><p className="suave">{sub}</p></div>
          </div>
          <div className="selo"><span className="ponto" />Dados fictícios, posição de 01/12/2026</div>
        </header>
        {erro && <div className="aviso-erro" role="alert">Não foi possível ler os dados ({erro}). Recarregue a página em alguns instantes.</div>}
        {!d && !erro && <div className="esqueleto"><div /><div /><div /></div>}
        {d && aba === "visao" && <Visao d={d} ir={setAba} />}
        {d && aba === "receber" && <Receber d={d} />}
        {d && aba === "pagar" && <Pagar d={d} />}
        {d && aba === "inad" && <Inad d={d} />}
        {d && aba === "caixa" && <Caixa d={d} />}
        <footer className="rodape">Get IT é uma empresa fictícia. Projeto de portfólio de Fernanda Gasparete, feito com React, Supabase e Vercel.</footer>
      </main>
    </div>
  );
}


/* ---------- ícones animados (mudam com o filtro, o cenário e a aba) ---------- */
const TIPO_STATUS = {
  "Recebido": "ok", "Pago": "ok", "Recuperado": "ok",
  "A vencer": "relogio", "Em negociação": "relogio",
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
      <div><b>{qtd} {rotulo}</b><span>{status ? `com status ${status.toLowerCase()}` : "em todos os status"}, {curto(total)}</span></div>
    </div>
  );
}

/* ---------- peças ---------- */
function Kpi({ titulo, valor, nota, tom, formato }) {
  return (
    <div className={"kpi" + (tom ? " " + tom : "")}>
      <p className="kpi-t">{titulo}</p>
      <p className="kpi-v"><Contador valor={valor} formato={formato} /></p>
      {nota && <p className="kpi-n">{nota}</p>}
    </div>
  );
}
function Bloco({ titulo, nota, children, classe = "" }) {
  return <section className={"bloco " + classe}>{(titulo || nota) && <div className="bloco-cab"><h2>{titulo}</h2>{nota && <p className="suave">{nota}</p>}</div>}{children}</section>;
}
function Dica({ active, payload, label, fmt = brl }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="dica">
      {label && <p className="dica-t">{label}</p>}
      {payload.filter((p) => p.value != null && !Array.isArray(p.value)).map((p) => (
        <p key={p.dataKey || p.name}><span style={{ background: p.color || p.payload?.fill }} />{p.name}<b>{fmt(p.value)}</b></p>
      ))}
    </div>
  );
}
const CENARIOS_COR = { Otimista: "#4E8F64", Base: "#1C1B19", Pessimista: "#D0603F" };
const eixo = { tick: { fill: C.cinza, fontSize: 11 }, axisLine: false, tickLine: false };
const Status = ({ s }) => <span className={"pilula " + s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s/g, "-")}>{s}</span>;
function Filtro({ rotulo, valor, opcoes, onChange }) {
  return (
    <label className="filtro"><span>{rotulo}</span>
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos</option>{opcoes.map((o) => <option key={o}>{o}</option>)}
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
      {!linhas.length && <p className="vazio">Nenhum lançamento com esses filtros. Troque ou limpe um filtro para ver resultados.</p>}
      {linhas.length > lim && <button className="btn-linha mais" onClick={() => setLim(lim + 50)}>Mostrar mais {Math.min(50, linhas.length - lim)} de {linhas.length - lim}</button>}
    </div>
  );
}
function Barras({ itens, cor = C.ouro, fmt = curto, total, onItem }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className={"barras" + (onItem ? " clicavel" : "")}>
      {itens.map((i) => {
        const conteudo = <>
          <div className="barras-l"><span>{i.nome}</span><b>{fmt(i.valor)}{total ? <em> {pct(i.valor / total)}</em> : null}</b></div>
          <div className="barras-trilho"><div style={{ width: `${(i.valor / max) * 100}%`, background: cor }} /></div>
        </>;
        return <li key={i.nome}>{onItem ? <button onClick={() => onItem(i.nome)}>{conteudo}</button> : conteudo}</li>;
      })}
    </ul>
  );
}


/* ---------- período (de / até) ---------- */
const PRESETS = [["Tudo", null, null], ["2026", "2026-01", "2026-12"], ["Últimos 3 meses", "2026-09", "2026-11"], ["Este mês", "2026-12", "2026-12"]];
const mesDe = (r, base, campos) => (base === "competencia" ? r.competencia : r[campos].slice(0, 7));
function usePeriodo(linhasTodas, campoVenc) {
  const meses = useMemo(() => [...new Set(linhasTodas.flatMap((r) => [r.competencia, r[campoVenc].slice(0, 7)]))].sort(), [linhasTodas, campoVenc]);
  const [p, setP] = useState({ base: "vencimento", de: meses[0], ate: meses.at(-1) });
  const filtra = (r) => { const m = mesDe(r, p.base, campoVenc); return m >= p.de && m <= p.ate; };
  return { p, setP, meses, filtra };
}
function Periodo({ p, setP, meses, rotuloBase }) {
  const aplica = ([, de, ate]) => setP({ ...p, de: de || meses[0], ate: ate || meses.at(-1) });
  const ativo = PRESETS.find(([, de, ate]) => (de || meses[0]) === p.de && (ate || meses.at(-1)) === p.ate)?.[0];
  return (
    <div className="periodo">
      <div className="periodo-linha">
        <div className="segmentos" role="group" aria-label="Atalhos de período">
          {PRESETS.map((x) => <button key={x[0]} className={ativo === x[0] ? "ativo" : ""} onClick={() => aplica(x)}>{x[0]}</button>)}
        </div>
        <label className="filtro mini"><span>De</span>
          <select value={p.de} onChange={(e) => setP({ ...p, de: e.target.value, ate: e.target.value > p.ate ? e.target.value : p.ate })}>{meses.map((m) => <option key={m} value={m}>{mesNome(m)}</option>)}</select>
        </label>
        <label className="filtro mini"><span>Até</span>
          <select value={p.ate} onChange={(e) => setP({ ...p, ate: e.target.value, de: e.target.value < p.de ? e.target.value : p.de })}>{meses.map((m) => <option key={m} value={m}>{mesNome(m)}</option>)}</select>
        </label>
        <div className="segmentos" role="group" aria-label="Data usada no filtro">
          <button className={p.base === "vencimento" ? "ativo" : ""} onClick={() => setP({ ...p, base: "vencimento" })}>Por vencimento</button>
          <button className={p.base === "competencia" ? "ativo" : ""} onClick={() => setP({ ...p, base: "competencia" })}>Por competência</button>
        </div>
      </div>
      <p className="periodo-texto">Mostrando {p.base === "vencimento" ? `${rotuloBase} com vencimento` : `${rotuloBase} com competência`} de <b>{mesNome(p.de)}</b> a <b>{mesNome(p.ate)}</b></p>
    </div>
  );
}

/* ---------- gaveta com os títulos ---------- */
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
          <button className="fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <Tabela linhas={linhas} colunas={colunas} />
      </aside>
    </div>
  );
}
const COLS_TITULOS = [
  { t: "NF", f: (r) => r.nf ?? "—" }, { t: "Cliente", f: (r) => r.cliente }, { t: "Vencimento", f: (r) => data(r.data_vencimento) },
  { t: "Atraso", n: 1, f: (r) => (r.dias_atraso ? `${r.dias_atraso} dias` : "—") }, { t: "Valor", n: 1, f: (r) => brl(r.valor) },
  { t: "Recuperado", n: 1, f: (r) => brl(r.recuperado ?? r.valor_recebido) }, { t: "Etapa", f: (r) => r.etapa || "—" }, { t: "Status", f: (r) => <Status s={r.status} /> },
];

/* ---------- série do caixa (realizado + leque de cenários) ---------- */
function serieCaixa(fluxo) {
  const m = {};
  const p = (mes) => (m[mes] ??= { mes, nome: mesNome(mes) });
  fluxo.forEach((f) => { p(f.mes)[f.cenario] = Number(f.saldo_final); });
  const real = fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes));
  const ult = real.at(-1);
  if (ult) ["Otimista", "Base", "Pessimista"].forEach((c) => (m[ult.mes][c] = Number(ult.saldo_final)));
  return Object.values(m).sort((a, b) => a.mes.localeCompare(b.mes)).map((x) => ({ ...x, faixa: x.Otimista != null ? [x.Pessimista, x.Otimista] : null }));
}
function GraficoCaixa({ fluxo, altura = 340, destaque }) {
  const op = (c) => (!destaque || destaque === c ? 1 : 0.18);
  const larg = (c, n) => (destaque === c ? 3.2 : n);
  const serie = serieCaixa(fluxo);
  const corte = fluxo.filter((f) => f.tipo === "Realizado").map((f) => f.mes).sort().at(-1);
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
        {corte && <ReferenceLine x={mesNome(corte)} stroke={C.cinza} strokeDasharray="2 4" label={{ value: "hoje", fill: C.cinza, fontSize: 11, position: "insideTopRight" }} />}
        <Area dataKey="faixa" name="Faixa de cenários" stroke="none" fill="url(#gFaixa)" fillOpacity={destaque ? 0.45 : 1} isAnimationActive={false} />
        <Area dataKey="Realizado" name="Realizado" stroke={C.ouro} strokeWidth={2.5} fill="url(#gReal)" isAnimationActive={false} dot={false} />
        <Line dataKey="Otimista" name="Otimista" stroke={C.verde} strokeOpacity={op("Otimista")} strokeWidth={larg("Otimista", 1.5)} strokeDasharray={destaque === "Otimista" ? "0" : "4 4"} dot={false} isAnimationActive={false} />
        <Line dataKey="Base" name="Base" stroke={C.escuro} strokeOpacity={op("Base")} strokeWidth={larg("Base", 2.5)} dot={false} isAnimationActive={false} />
        {destaque && (() => { const ult = serie.at(-1); const v = ult?.[destaque]; return v != null ? <ReferenceDot x={ult.nome} y={v} r={6} fill={CENARIOS_COR[destaque]} stroke="#fff" strokeWidth={2} label={{ value: curto(v), position: "left", fill: CENARIOS_COR[destaque], fontSize: 13, fontWeight: 700 }} /> : null; })()}
        <Line dataKey="Pessimista" name="Pessimista" stroke={C.coral} strokeOpacity={op("Pessimista")} strokeWidth={larg("Pessimista", 1.5)} strokeDasharray={destaque === "Pessimista" ? "0" : "4 4"} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
const Legenda = ({ itens }) => <div className="legenda">{itens.map(([n, c, tr]) => <span key={n}><i style={{ background: c, opacity: tr ? 0.6 : 1 }} />{n}</span>)}</div>;

/* ---------- Visão geral ---------- */
function Visao({ d, ir }) {
  const real = d.fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes));
  const caixa = real.at(-1)?.saldo_final ?? 0;
  const negativo = d.fluxo.filter((f) => f.cenario === "Pessimista" && f.saldo_final < 0).sort((a, b) => a.mes.localeCompare(b.mes))[0];
  const baseJun = d.fluxo.find((f) => f.cenario === "Base" && f.mes === "2027-06")?.saldo_final ?? 0;
  const abertoR = d.cr.filter((r) => ["A vencer", "Vencido", "Em cobrança"].includes(r.status));
  const aReceber = soma(abertoR, aberto);
  const aPagar = soma(d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status)), (r) => r.valor);
  const inad = soma(d.cr.filter((r) => r.status === "Em cobrança"), aberto);
  const cr26 = d.cr.filter((r) => r.competencia.startsWith("2026"));
  const fat = soma(cr26, (r) => r.valor);
  const topCli = agrupar(cr26, "cliente", (r) => r.valor);
  const top5 = soma(topCli.slice(0, 5), (x) => x.valor) / fat;
  const faixas = [["A vencer", (r) => r.status === "A vencer"], ["1 a 30 dias", (r) => r.status !== "A vencer" && r.dias_atraso <= 30],
    ["31 a 90 dias", (r) => r.dias_atraso > 30 && r.dias_atraso <= 90], ["91 a 180 dias", (r) => r.dias_atraso > 90 && r.dias_atraso <= 180], ["Mais de 180 dias", (r) => r.dias_atraso > 180]];
  const cores = [C.verde, C.ouroClaro, C.ouro, C.coral, "#A8483A"];
  const aging = faixas.map(([n, f], i) => ({ nome: n, valor: soma(abertoR.filter(f), aberto), cor: cores[i], linhas: abertoR.filter(f) }));
  const [faixaAberta, setFaixaAberta] = useState(null);
  const mensal = useMemo(() => {
    const m = {};
    cr26.forEach((r) => { (m[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Receita: 0, Despesa: 0 }).Receita += Number(r.valor); });
    d.cp.filter((r) => r.competencia.startsWith("2026")).forEach((r) => { (m[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Receita: 0, Despesa: 0 }).Despesa += Number(r.valor); });
    return Object.values(m).sort((a, b) => a.k.localeCompare(b.k)).map((x) => ({ ...x, Margem: x.Receita - x.Despesa }));
  }, [d]);
  return (
    <div className="grade-visao">
      <section className="heroi">
        <div className="heroi-cab">
          <div>
            <p className="kpi-t">Saldo em caixa em 30/11/2026</p>
            <p className="heroi-v"><Contador valor={caixa} formato={brl} /></p>
          </div>
          {negativo && (
            <button className="alerta-chip" onClick={() => ir("caixa")}>
              <span className="ponto coral" />No cenário pessimista o caixa fica negativo em {mesNome(negativo.mes)}. Ver projeção
            </button>
          )}
        </div>
        <GraficoCaixa fluxo={d.fluxo} />
        <Legenda itens={[["Realizado", C.ouro], ["Base", C.escuro], ["Otimista", C.verde, 1], ["Pessimista", C.coral, 1], ["Faixa entre cenários", C.ouroClaro, 1]]} />
      </section>
      <div className="pilha">
        <Kpi titulo="A receber em aberto" valor={aReceber} nota={`${abertoR.length} faturas, incluindo vencidas`} />
        <Kpi titulo="A pagar em aberto" valor={aPagar} nota="Inclui renovação de licenças de jan/27" />
        <Kpi titulo="Inadimplência acima de 30 dias" valor={inad} tom="ruim" nota={`${pct(inad / fat)} do faturado em 2026`} />
        <Kpi titulo="Saldo projetado em jun/27" valor={baseJun} nota="Cenário base" />
      </div>
      <Bloco titulo="Envelhecimento da carteira" nota={`${curto(aReceber)} em aberto por faixa de atraso`} classe="largo">
        <div className="aging">{aging.map((a) => <div key={a.nome} style={{ flex: Math.max(a.valor, aReceber * 0.04), background: a.cor }} title={`${a.nome}: ${brl(a.valor)}`} />)}</div>
        <div className="aging-leg">{aging.map((a) => <button key={a.nome} onClick={() => setFaixaAberta(a)}><span><i style={{ background: a.cor }} />{a.nome}</span><b>{curto(a.valor)}</b><em>{pct(a.valor / aReceber, 0)} · ver {a.linhas.length} títulos</em></button>)}</div>
        <Gaveta aberta={!!faixaAberta} titulo={faixaAberta ? `Títulos ${faixaAberta.nome.toLowerCase()}` : ""} sub={faixaAberta ? `${faixaAberta.linhas.length} títulos, ${brl(faixaAberta.valor)} em aberto` : ""}
          linhas={faixaAberta ? [...faixaAberta.linhas].sort((a, b) => b.dias_atraso - a.dias_atraso || b.valor - a.valor) : []}
          colunas={[COLS_TITULOS[0], COLS_TITULOS[1], COLS_TITULOS[2], COLS_TITULOS[3], { t: "Em aberto", n: 1, f: (r) => brl(aberto(r)) }, COLS_TITULOS[7]]} onFechar={() => setFaixaAberta(null)} />
      </Bloco>
      <Bloco titulo="Receita e despesa por mês" nota="Por competência, em 2026" classe="largo">
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={mensal} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs><linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.ouro} stopOpacity="1" /><stop offset="1" stopColor={C.ouroClaro} stopOpacity=".7" /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar dataKey="Receita" fill="url(#gRec)" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey="Despesa" fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Line dataKey="Margem" stroke={C.verde} strokeWidth={2} dot={{ r: 3, fill: C.verde }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[["Receita", C.ouro], ["Despesa", C.despesa], ["Margem", C.verde]]} />
      </Bloco>
      <Bloco titulo="Maiores clientes" nota={`Os 5 maiores somam ${pct(top5, 0)} do faturamento de 2026`}>
        <Barras itens={topCli.slice(0, 8)} total={fat} />
      </Bloco>
      <Bloco titulo="Maiores fornecedores" nota="Gastos lançados em 2026">
        <Barras itens={agrupar(d.cp.filter((r) => r.competencia.startsWith("2026")), "fornecedor", (r) => r.valor).slice(0, 8)} cor={C.escuro} />
      </Bloco>
    </div>
  );
}

/* ---------- Contas a receber ---------- */
function Receber({ d }) {
  const [f, setF] = useState({ status: "", cliente: "", segmento: "" });
  const per = usePeriodo(d.cr, "data_vencimento");
  const linhas = useMemo(() => d.cr.filter((r) => per.filtra(r) && (!f.status || r.status === f.status) && (!f.cliente || r.cliente === f.cliente) && (!f.segmento || r.segmento === f.segmento))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f, per.p]);
  const mensal = useMemo(() => {
    const m = {};
    linhas.forEach((r) => { const x = (m[r.competencia] ??= { k: r.competencia, nome: mesNome(r.competencia), Faturado: 0, Recebido: 0 }); x.Faturado += Number(r.valor); x.Recebido += Number(r.valor_recebido); });
    return Object.values(m).sort((a, b) => a.k.localeCompare(b.k)).map((x) => ({ ...x, taxa: x.Faturado ? x.Recebido / x.Faturado : 0 }));
  }, [linhas]);
  const fat = soma(linhas, (r) => r.valor), rec = soma(linhas, (r) => r.valor_recebido);
  const pontuais = linhas.filter((r) => r.status === "Recebido").length, pagas = linhas.filter((r) => r.data_recebimento).length;
  return (
    <>
      <Periodo {...per} rotuloBase="faturas" />
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cr, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo="Segmento" valor={f.segmento} opcoes={opc(d.cr, (r) => r.segmento)} onChange={(v) => setF({ ...f, segmento: v })} />
        <Filtro rotulo="Cliente" valor={f.cliente} opcoes={opc(d.cr, (r) => r.cliente)} onChange={(v) => setF({ ...f, cliente: v })} />
        <ChipFiltro status={f.status} qtd={linhas.length} total={fat} rotulo="faturas" />
      </div>
      <div className="kpis">
        <Kpi titulo="Faturado" valor={fat} nota={`${linhas.length} faturas`} />
        <Kpi titulo="Recebido" valor={rec} tom="bom" nota={`${pct(fat ? rec / fat : 0)} do faturado`} />
        <Kpi titulo="A vencer" valor={soma(linhas.filter((r) => r.status === "A vencer"), aberto)} />
        <Kpi titulo="Pagas em dia" valor={pagas ? pontuais / pagas : 0} formato={(v) => pct(v, 0)} nota="Das faturas já recebidas" />
      </div>
      <Bloco titulo="Faturado e recebido por competência" nota="A linha mostra a taxa de recebimento de cada mês">
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={mensal} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis yAxisId="v" {...eixo} tickFormatter={curto} width={78} />
            <YAxis yAxisId="t" orientation="right" {...eixo} domain={[0, 1]} tickFormatter={(v) => pct(v, 0)} width={44} />
            <Tooltip content={<Dica fmt={(v) => (v <= 1 ? pct(v) : brl(v))} />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <Bar yAxisId="v" dataKey="Faturado" fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Bar yAxisId="v" dataKey="Recebido" fill={C.ouro} radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Line yAxisId="t" dataKey="taxa" name="Taxa de recebimento" stroke={C.verde} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[["Faturado", C.despesa], ["Recebido", C.ouro], ["Taxa de recebimento", C.verde]]} />
      </Bloco>
      <Bloco>
        <Tabela linhas={linhas} colunas={[
          { t: "NF", f: (r) => r.nf }, { t: "Cliente", f: (r) => r.cliente }, { t: "Serviço", f: (r) => r.servico },
          { t: "Competência", f: (r) => mesNome(r.competencia) }, { t: "Vencimento", f: (r) => data(r.data_vencimento) },
          { t: "Valor", n: 1, f: (r) => brl(r.valor) }, { t: "Recebido", n: 1, f: (r) => brl(r.valor_recebido) },
          { t: "Atraso", n: 1, f: (r) => (r.dias_atraso ? `${r.dias_atraso} dias` : "—") }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Bloco>
    </>
  );
}

/* ---------- Contas a pagar ---------- */
const CORES_CAT = ["#1C1B19", "#B08A4A", "#D9BC86", "#3A3733", "#C9B48E", "#8A8378", "#E8DCC4", "#5C574F", "#A08254", "#BDB5A8", "#2B2926", "#EFE6D4", "#6F685E"];
const ESCUROS = new Set([0, 1, 3, 5, 7, 8, 10, 12]);
function Celula(props) {
  const { x, y, width, height, index, name, value } = props;
  if (width < 2 || height < 2) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={10} fill={CORES_CAT[index % CORES_CAT.length]} stroke="#FFFFFF" strokeWidth={3} />
      {width > 90 && height > 44 && <><text x={x + 12} y={y + 22} fill={ESCUROS.has(index % 13) ? "#FFFFFF" : "#1C1B19"} fontSize={13} fontWeight={600}>{name}</text>
        <text x={x + 12} y={y + 40} fill={ESCUROS.has(index % 13) ? "#FFFFFF" : "#1C1B19"} fontSize={12} opacity={0.75}>{curto(value)}</text></>}
    </g>
  );
}
function Pagar({ d }) {
  const [f, setF] = useState({ status: "", categoria: "", centro: "" });
  const per = usePeriodo(d.cp, "data_vencimento");
  const linhas = useMemo(() => d.cp.filter((r) => per.filtra(r) && (!f.status || r.status === f.status) && (!f.categoria || r.categoria === f.categoria) && (!f.centro || r.centro_custo === f.centro))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f, per.p]);
  const cats = agrupar(linhas, "categoria", (r) => r.valor).map((c) => ({ name: c.nome, size: c.valor }));
  const proximos = d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status)).sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
  return (
    <>
      <Periodo {...per} rotuloBase="contas" />
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cp, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo="Categoria" valor={f.categoria} opcoes={opc(d.cp, (r) => r.categoria)} onChange={(v) => setF({ ...f, categoria: v })} />
        <Filtro rotulo="Centro de custo" valor={f.centro} opcoes={opc(d.cp, (r) => r.centro_custo)} onChange={(v) => setF({ ...f, centro: v })} />
        <ChipFiltro status={f.status} qtd={linhas.length} total={soma(linhas, (r) => r.valor)} rotulo="lançamentos" />
      </div>
      <div className="kpis">
        <Kpi titulo="Total lançado" valor={soma(linhas, (r) => r.valor)} nota={`${linhas.length} lançamentos`} />
        <Kpi titulo="Pago" valor={soma(linhas, (r) => r.valor_pago)} tom="bom" />
        <Kpi titulo="A vencer" valor={soma(linhas.filter((r) => r.status === "A vencer"), (r) => r.valor)} />
        <Kpi titulo="Vencido" valor={soma(linhas.filter((r) => r.status === "Vencido"), (r) => r.valor)} tom="ruim" />
      </div>
      <div className="duas">
        <Bloco titulo="Para onde vai o dinheiro" nota="Cada bloco é proporcional ao gasto da categoria">
          <ResponsiveContainer width="100%" height={340}>
            <Treemap data={cats} dataKey="size" nameKey="name" content={<Celula />} isAnimationActive={false}>
              <Tooltip content={<Dica />} />
            </Treemap>
          </ResponsiveContainer>
        </Bloco>
        <Bloco titulo="Próximos vencimentos" nota={`${proximos.length} pagamentos, ${curto(soma(proximos, (r) => r.valor))} no total`}>
          <ul className="agenda">
            {proximos.slice(0, 7).map((r) => {
              const [a, m, dia] = r.data_vencimento.split("-");
              return (
                <li key={r.id} className={r.status === "Vencido" ? "atrasado" : ""}>
                  <div className="dia"><b>{dia}</b><span>{MESES[+m - 1]}</span></div>
                  <div className="quem"><p>{r.fornecedor}</p><span>{r.descricao}</span></div>
                  <b className="quanto">{curto(r.valor)}</b>
                </li>
              );
            })}
          </ul>
        </Bloco>
      </div>
      <Bloco>
        <Tabela linhas={linhas} colunas={[
          { t: "PO", f: (r) => r.po }, { t: "NF", f: (r) => r.nf }, { t: "Fornecedor", f: (r) => r.fornecedor }, { t: "Categoria", f: (r) => r.categoria },
          { t: "Centro de custo", f: (r) => r.centro_custo }, { t: "Vencimento", f: (r) => data(r.data_vencimento) },
          { t: "Valor", n: 1, f: (r) => brl(r.valor) }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Bloco>
    </>
  );
}

/* ---------- Inadimplência ---------- */
const ETAPAS = ["Cobrança amigável", "Acordo firmado", "Protesto", "Jurídico", "Baixa como perda"];
function Inad({ d }) {
  const abertos = d.rec.filter((r) => !["Recuperado", "Perda"].includes(r.status));
  const emAberto = soma(abertos, (r) => r.valor_original - r.valor_recuperado);
  const recuperado = soma(d.rec, (r) => r.valor_recuperado), original = soma(d.rec, (r) => r.valor_original);
  const perdas = soma(d.rec.filter((r) => r.status === "Perda"), (r) => r.valor_original);
  const taxa = original ? recuperado / original : 0;
  const etapas = ETAPAS.map((e) => {
    const g = d.rec.filter((r) => r.etapa === e);
    return { nome: e, qtd: g.length, original: soma(g, (r) => r.valor_original), recuperado: soma(g, (r) => r.valor_recuperado) };
  });
  const maxE = Math.max(...etapas.map((e) => e.original), 1);
  const devedores = agrupar(abertos, "cliente", (r) => r.valor_original - r.valor_recuperado).slice(0, 6);
  const [sel, setSel] = useState(null);
  const titulos = (lista) => lista.map((r) => { const f = d.crPorId[r.conta_receber_id] || {}; return { ...f, id: r.id, cliente: r.cliente, valor: r.valor_original, recuperado: r.valor_recuperado, etapa: r.etapa, status: r.status }; })
    .sort((a, b) => (b.dias_atraso || 0) - (a.dias_atraso || 0));
  const abrir = (tipo, nome) => {
    const lista = tipo === "etapa" ? d.rec.filter((r) => r.etapa === nome) : abertos.filter((r) => r.cliente === nome);
    setSel({ titulo: tipo === "etapa" ? `Etapa: ${nome}` : nome, linhas: titulos(lista),
      sub: `${lista.length} títulos, ${brl(soma(lista, (r) => r.valor_original))} em cobrança, ${brl(soma(lista, (r) => r.valor_recuperado))} recuperado` });
  };
  return (
    <>
      <div className="kpis">
        <Kpi titulo="Em cobrança agora" valor={emAberto} tom="ruim" nota={`${abertos.length} faturas em aberto`} />
        <Kpi titulo="Já recuperado" valor={recuperado} tom="bom" />
        <Kpi titulo="Valor que entrou em cobrança" valor={original} nota={`${d.rec.length} faturas desde fev/26`} />
        <Kpi titulo="Baixado como perda" valor={perdas} />
      </div>
      <div className="duas">
        <Bloco titulo="Taxa de recuperação" nota="Quanto do valor que entrou em cobrança já voltou para o caixa">
          <div className="medidor">
            <ResponsiveContainer width="100%" height={260}>
              <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ v: taxa * 100 }]} startAngle={210} endAngle={-30}>
                <defs><linearGradient id="gMed" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={C.ouro} /><stop offset="1" stopColor={C.ouroClaro} /></linearGradient></defs>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="v" cornerRadius={20} fill="url(#gMed)" background={{ fill: C.linha }} isAnimationActive={false} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="medidor-v"><b><Contador valor={taxa} formato={(v) => pct(v, 0)} /></b><span>{curto(recuperado)} de {curto(original)}</span></div>
          </div>
        </Bloco>
        <Bloco titulo="Funil de cobrança" nota="Valor que passou por cada etapa e quanto foi recuperado nela">
          <ul className="funil">
            {etapas.map((e) => (
              <li key={e.nome} role="button" tabIndex={0} onClick={() => abrir("etapa", e.nome)} onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && abrir("etapa", e.nome)}>
                <div className="funil-l"><span>{e.nome}</span><em>{e.qtd} faturas</em></div>
                <div className="funil-trilho">
                  <div className="funil-total" style={{ width: `${(e.original / maxE) * 100}%` }}>
                    <div className="funil-rec" style={{ width: `${e.original ? (e.recuperado / e.original) * 100 : 0}%` }} />
                  </div>
                </div>
                <div className="funil-v"><b>{curto(e.original)}</b><span>{e.original ? pct(e.recuperado / e.original, 0) : "0%"} recuperado</span></div>
              </li>
            ))}
          </ul>
          <Legenda itens={[["Recuperado", C.verde], ["Valor em cobrança", C.despesa]]} />
          <p className="dica-clique">Toque numa etapa para ver os títulos.</p>
        </Bloco>
      </div>
      <div className="duas">
        <Bloco titulo="Maiores devedores" nota="Saldo em aberto por cliente. Toque num cliente para ver os títulos."><Barras itens={devedores} cor={C.coral} onItem={(n) => abrir("cliente", n)} /></Bloco>
        <Gaveta aberta={!!sel} titulo={sel?.titulo} sub={sel?.sub} linhas={sel?.linhas || []} colunas={COLS_TITULOS} onFechar={() => setSel(null)} />
        <Bloco titulo="Carteira em recuperação" nota="Entradas mais recentes primeiro">
          <Tabela linhas={[...d.rec].sort((a, b) => b.data_entrada_cobranca.localeCompare(a.data_entrada_cobranca))} colunas={[
            { t: "Cliente", f: (r) => r.cliente }, { t: "Entrada", f: (r) => data(r.data_entrada_cobranca) }, { t: "Etapa", f: (r) => r.etapa },
            { t: "Original", n: 1, f: (r) => curto(r.valor_original) }, { t: "Status", f: (r) => <Status s={r.status} /> },
          ]} />
        </Bloco>
      </div>
    </>
  );
}

/* ---------- Fluxo de caixa ---------- */
const CENARIOS = { Otimista: C.verde, Base: C.escuro, Pessimista: C.coral };
function Caixa({ d }) {
  const [cen, setCen] = useState("Base");
  const prev = d.fluxo.filter((f) => f.cenario === cen).sort((a, b) => a.mes.localeCompare(b.mes));
  const negativo = d.fluxo.filter((f) => f.tipo === "Previsto" && f.saldo_final < 0).sort((a, b) => a.mes.localeCompare(b.mes))[0];
  const ini = prev[0]?.saldo_inicial ?? 0, fim = prev.at(-1)?.saldo_final ?? 0, menor = prev.reduce((m, x) => (x.saldo_final < m.saldo_final ? x : m), prev[0] || {});
  const barras = prev.map((x) => ({ nome: mesNome(x.mes), Entradas: Number(x.entradas), Saídas: -Number(x.saidas), Líquido: x.entradas - x.saidas, Saldo: Number(x.saldo_final) }));
  return (
    <>
      {negativo && (
        <div className="faixa-alerta" role="status">
          <span className="ponto coral" />
          <p>No cenário <b>pessimista</b> o caixa fica negativo a partir de <b>{mesNome(negativo.mes)}</b>. O que pesa é a renovação anual de licenças de R$ 640 mil em 15/01/2027, somada a uma queda de 10% na receita.</p>
        </div>
      )}
      <Bloco titulo="Saldo realizado e projeção" nota="Escolha um cenário para destacá-lo. A área clara mostra a distância entre o melhor e o pior.">
        <div className="seletor" role="tablist" aria-label="Cenário">
          {Object.keys(CENARIOS).map((c) => (
            <button key={c} role="tab" aria-selected={c === cen} className={c === cen ? "ativo" : ""} onClick={() => setCen(c)}>
              {c === cen ? <IconeAnimado key={c} tipo={c === "Otimista" ? "sobe" : c === "Pessimista" ? "desce" : "estavel"} tam={22} /> : <i style={{ background: CENARIOS[c] }} />}{c}
            </button>
          ))}
        </div>
        <GraficoCaixa fluxo={d.fluxo} altura={380} destaque={cen} />
        <Legenda itens={[["Realizado", C.ouro], ["Base", C.escuro], ["Otimista", C.verde, 1], ["Pessimista", C.coral, 1]]} />
      </Bloco>
      <div className="kpis">
        <Kpi titulo="Saldo inicial em dez/26" valor={ini} />
        <Kpi titulo="Saldo final em jun/27" valor={fim} tom={fim < 0 ? "ruim" : fim > ini ? "bom" : ""} nota={`${fim >= ini ? "+" : "−"}${curto(Math.abs(fim - ini))} no período`} />
        <Kpi titulo="Menor saldo do período" valor={menor?.saldo_final ?? 0} tom={(menor?.saldo_final ?? 0) < 0 ? "ruim" : ""} nota={menor?.mes ? `em ${mesNome(menor.mes)}` : ""} />
      </div>
      <Bloco titulo={`Entradas e saídas mês a mês, cenário ${cen.toLowerCase()}`} nota="Barras acima da linha são entradas, abaixo são saídas">
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={barras} stackOffset="sign" margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.linha} />
            <XAxis dataKey="nome" {...eixo} /><YAxis {...eixo} tickFormatter={curto} width={78} />
            <Tooltip content={<Dica fmt={(v) => brl(Math.abs(v))} />} cursor={{ fill: "rgba(176,138,74,.07)" }} />
            <ReferenceLine y={0} stroke={C.cinza} />
            <Bar dataKey="Entradas" stackId="s" fill={C.ouro} radius={[6, 6, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            <Bar dataKey="Saídas" stackId="s" fill={C.despesa} radius={[6, 6, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            <Line dataKey="Saldo" stroke={CENARIOS[cen]} strokeWidth={2.5} dot={{ r: 3, fill: CENARIOS[cen] }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <Legenda itens={[["Entradas", C.ouro], ["Saídas", C.despesa], ["Saldo final", CENARIOS[cen]]]} />
      </Bloco>
      <Bloco>
        <Tabela linhas={prev} colunas={[
          { t: "Mês", f: (r) => mesNome(r.mes) }, { t: "Saldo inicial", n: 1, f: (r) => brl(r.saldo_inicial) }, { t: "Entradas", n: 1, f: (r) => brl(r.entradas) },
          { t: "Saídas", n: 1, f: (r) => brl(r.saidas) }, { t: "Saldo final", n: 1, f: (r) => <b className={r.saldo_final < 0 ? "neg" : ""}>{brl(r.saldo_final)}</b> },
        ]} />
        <p className="nota">Premissas: otimista com receita 5% maior, recuperação de 50% do valor em cobrança e custos 2% menores. Base com recuperação de 30%. Pessimista com receita 10% menor, recuperação de 10% e custos 4% maiores. Crescimento de 1,2% ao mês em todos.</p>
      </Bloco>
    </>
  );
}
