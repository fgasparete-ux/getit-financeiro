import { useEffect, useMemo, useState } from "react";
import { supabase, configurado } from "./supabase";
import logo from "./logo.svg";
import logoEscuro from "./logo-escuro.svg";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend, ReferenceLine,
} from "recharts";

/* ---------- formatação ---------- */
const OURO = "#BFA06A", PRETO = "#111111", CINZA = "#8A8A8A", VERM = "#B4463C", VERDE = "#3E7D5A";
const brl = (v) => (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const curto = (v) => {
  const a = Math.abs(v);
  if (a >= 1e6) return `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e3) return `R$ ${(v / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return brl(v);
};
const data = (d) => (d ? d.split("-").reverse().join("/") : "—");
const mesNome = (m) => {
  const [a, mm] = m.split("-");
  return ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"][+mm - 1] + "/" + a.slice(2);
};
const soma = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const aberto = (r) => Number(r.valor) - Number(r.valor_recebido || 0);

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

  if (!configurado) return <Aviso texto="Faltam as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY na Vercel." />;
  if (carregando) return <Aviso texto="Carregando..." />;
  if (telaLogin && !sessao) return <Login onVoltar={() => setTelaLogin(false)} />;
  return <Painel email={sessao?.user?.email} onEntrar={() => setTelaLogin(true)} />;
}

function Aviso({ texto }) {
  return <div className="centro"><img src={logo} alt="Get IT" className="logo-login" /><p>{texto}</p></div>;
}

function Login({ onVoltar }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const entrar = async (e) => {
    e.preventDefault(); setEnviando(true); setErro("");
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) setErro("E-mail ou senha incorretos.");
    setEnviando(false);
  };
  return (
    <div className="login-fundo">
      <form className="login-card" onSubmit={entrar}>
        <img src={logoEscuro} alt="Get IT" className="logo-login" />
        <h1>Gestão Financeira</h1>
        <p className="sub">Acesso restrito</p>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Senha<input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
        {erro && <p className="erro">{erro}</p>}
        <button disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
        <button type="button" className="voltar" onClick={onVoltar}>← Voltar ao painel</button>
        <p className="rodape">Projeto de portfólio · dados fictícios</p>
      </form>
    </div>
  );
}

/* ---------- painel ---------- */
const ABAS = ["Visão geral", "Contas a receber", "Contas a pagar", "Inadimplência", "Fluxo de caixa"];

function Painel({ email, onEntrar }) {
  const [aba, setAba] = useState(ABAS[0]);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const tabelas = ["clientes", "fornecedores", "contas_receber", "contas_pagar", "recuperacao_credito", "fluxo_caixa"];
    Promise.all(tabelas.map((t) => supabase.from(t).select("*").limit(5000))).then((res) => {
      const falha = res.find((r) => r.error);
      if (falha) { setErro(falha.error.message); return; }
      const [cli, forn, cr, cp, rec, fluxo] = res.map((r) => r.data);
      const nomeCli = Object.fromEntries(cli.map((c) => [c.id, c.nome]));
      const nomeForn = Object.fromEntries(forn.map((f) => [f.id, f.nome]));
      setD({
        cli, forn, fluxo,
        cr: cr.map((r) => ({ ...r, cliente: nomeCli[r.cliente_id] })),
        cp: cp.map((r) => ({ ...r, fornecedor: nomeForn[r.fornecedor_id] })),
        rec: rec.map((r) => ({ ...r, cliente: nomeCli[r.cliente_id] })),
      });
    });
  }, []);

  return (
    <div>
      <header className="topo">
        <img src={logoEscuro} alt="Get IT" className="logo-topo" />
        <nav>{ABAS.map((a) => <button key={a} className={a === aba ? "ativa" : ""} onClick={() => setAba(a)}>{a}</button>)}</nav>
        <div className="usuario">{email
          ? <><span>{email}</span><button onClick={() => supabase.auth.signOut()}>Sair</button></>
          : <><span>Modo visitante · dados fictícios</span><button onClick={onEntrar}>Entrar</button></>}</div>
      </header>
      <main>
        {erro && <p className="erro">Erro ao ler os dados: {erro}</p>}
        {!d && !erro && <p className="sub">Carregando dados...</p>}
        {d && aba === ABAS[0] && <VisaoGeral d={d} />}
        {d && aba === ABAS[1] && <Receber d={d} />}
        {d && aba === ABAS[2] && <Pagar d={d} />}
        {d && aba === ABAS[3] && <Inadimplencia d={d} />}
        {d && aba === ABAS[4] && <Fluxo d={d} />}
        <p className="rodape">Get IT é uma empresa fictícia. Dados gerados para fins de portfólio · data-base 01/12/2026</p>
      </main>
    </div>
  );
}

/* ---------- componentes ---------- */
function Kpi({ titulo, valor, sub, cor }) {
  return <div className="kpi"><span>{titulo}</span><strong style={{ color: cor }}>{valor}</strong>{sub && <small>{sub}</small>}</div>;
}
function Card({ titulo, children, largo }) {
  return <section className={"card" + (largo ? " largo" : "")}>{titulo && <h3>{titulo}</h3>}{children}</section>;
}
function Filtro({ rotulo, valor, opcoes, onChange }) {
  return (
    <label className="filtro">{rotulo}
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos</option>
        {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
function Tabela({ colunas, linhas }) {
  const [limite, setLimite] = useState(50);
  return (
    <div className="tabela-wrap">
      <table>
        <thead><tr>{colunas.map((c) => <th key={c.t} className={c.n ? "num" : ""}>{c.t}</th>)}</tr></thead>
        <tbody>{linhas.slice(0, limite).map((l, i) => (
          <tr key={l.id || i}>{colunas.map((c) => <td key={c.t} className={c.n ? "num" : ""}>{c.f(l)}</td>)}</tr>
        ))}</tbody>
      </table>
      {linhas.length > limite && <button className="mais" onClick={() => setLimite(limite + 100)}>Mostrar mais ({linhas.length - limite})</button>}
      {!linhas.length && <p className="sub">Nenhum registro.</p>}
    </div>
  );
}
const Status = ({ s }) => <span className={"tag " + s.toLowerCase().replace(/\s/g, "-")}>{s}</span>;
const opc = (arr, f) => [...new Set(arr.map(f))].filter(Boolean).sort();
const eixoY = { tickFormatter: curto, width: 80, tick: { fontSize: 11, fill: CINZA } };
const eixoX = { tick: { fontSize: 11, fill: CINZA } };
const dica = { formatter: (v) => brl(v), contentStyle: { borderRadius: 10, border: "1px solid #eee" } };

function TopBarras({ dados, cor }) {
  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart data={dados} layout="vertical" margin={{ left: 10, right: 20 }}>
        <XAxis type="number" tickFormatter={curto} tick={{ fontSize: 11, fill: CINZA }} />
        <YAxis type="category" dataKey="nome" width={170} tick={{ fontSize: 11, fill: PRETO }} />
        <Tooltip {...dica} />
        <Bar isAnimationActive={false} maxBarSize={30} dataKey="valor" name="Valor" fill={cor} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
const ranking = (arr, chave, valor, n = 10) => {
  const m = {};
  arr.forEach((x) => { m[x[chave]] = (m[x[chave]] || 0) + Number(valor(x)); });
  return Object.entries(m).map(([nome, v]) => ({ nome, valor: v })).sort((a, b) => b.valor - a.valor).slice(0, n);
};

/* ---------- abas ---------- */
function VisaoGeral({ d }) {
  const real = d.fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes));
  const caixa = real.at(-1)?.saldo_final ?? 0;
  const aReceber = soma(d.cr.filter((r) => ["A vencer", "Vencido", "Em cobrança"].includes(r.status)), aberto);
  const aPagar = soma(d.cp.filter((r) => ["A vencer", "Vencido"].includes(r.status)), (r) => r.valor);
  const inad = soma(d.cr.filter((r) => r.status === "Em cobrança"), aberto);
  const fat2026 = soma(d.cr.filter((r) => r.competencia.startsWith("2026")), (r) => r.valor);
  const recuperado = soma(d.rec, (r) => r.valor_recuperado);
  const serie = serieFluxo(d.fluxo);
  return (
    <>
      <div className="kpis">
        <Kpi titulo="Saldo em caixa" valor={curto(caixa)} sub="em 30/11/2026" />
        <Kpi titulo="A receber em aberto" valor={curto(aReceber)} sub="inclui vencidos" />
        <Kpi titulo="A pagar em aberto" valor={curto(aPagar)} />
        <Kpi titulo="Inadimplência (+30 dias)" valor={curto(inad)} sub={`${((inad / fat2026) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do faturado em 2026`} cor={VERM} />
        <Kpi titulo="Recuperado em cobrança" valor={curto(recuperado)} cor={VERDE} />
      </div>
      <div className="grade">
        <Card titulo="Saldo de caixa: realizado e previsto" largo>
          <GraficoFluxo serie={serie} />
        </Card>
        <Card titulo="Maiores clientes (faturamento 2026)">
          <TopBarras dados={ranking(d.cr.filter((r) => r.competencia.startsWith("2026")), "cliente", (r) => r.valor)} cor={OURO} />
        </Card>
        <Card titulo="Maiores fornecedores (gastos 2026)">
          <TopBarras dados={ranking(d.cp.filter((r) => r.competencia.startsWith("2026")), "fornecedor", (r) => r.valor)} cor={PRETO} />
        </Card>
      </div>
    </>
  );
}

function Receber({ d }) {
  const [f, setF] = useState({ status: "", cliente: "", competencia: "" });
  const linhas = useMemo(() => d.cr
    .filter((r) => (!f.status || r.status === f.status) && (!f.cliente || r.cliente === f.cliente) && (!f.competencia || r.competencia === f.competencia))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f]);
  const porMes = useMemo(() => {
    const m = {};
    linhas.forEach((r) => { m[r.competencia] ??= { mes: mesNome(r.competencia), k: r.competencia, Faturado: 0, Recebido: 0 };
      m[r.competencia].Faturado += Number(r.valor); m[r.competencia].Recebido += Number(r.valor_recebido); });
    return Object.values(m).sort((a, b) => a.k.localeCompare(b.k));
  }, [linhas]);
  return (
    <>
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cr, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo="Cliente" valor={f.cliente} opcoes={opc(d.cr, (r) => r.cliente)} onChange={(v) => setF({ ...f, cliente: v })} />
        <Filtro rotulo="Competência" valor={f.competencia} opcoes={opc(d.cr, (r) => r.competencia)} onChange={(v) => setF({ ...f, competencia: v })} />
      </div>
      <div className="kpis">
        <Kpi titulo="Faturado" valor={curto(soma(linhas, (r) => r.valor))} sub={`${linhas.length} faturas`} />
        <Kpi titulo="Recebido" valor={curto(soma(linhas, (r) => r.valor_recebido))} cor={VERDE} />
        <Kpi titulo="A vencer" valor={curto(soma(linhas.filter((r) => r.status === "A vencer"), aberto))} />
        <Kpi titulo="Vencido / em cobrança" valor={curto(soma(linhas.filter((r) => ["Vencido", "Em cobrança"].includes(r.status)), aberto))} cor={VERM} />
      </div>
      <Card titulo="Faturado x recebido por competência" largo>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={porMes}><CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="mes" {...eixoX} /><YAxis {...eixoY} />
            <Tooltip {...dica} /><Legend /><Bar isAnimationActive={false} dataKey="Faturado" fill={PRETO} radius={[4, 4, 0, 0]} /><Bar isAnimationActive={false} dataKey="Recebido" fill={OURO} radius={[4, 4, 0, 0]} /></BarChart>
        </ResponsiveContainer>
      </Card>
      <Card largo>
        <Tabela linhas={linhas} colunas={[
          { t: "NF", f: (r) => r.nf }, { t: "Cliente", f: (r) => r.cliente }, { t: "Serviço", f: (r) => r.servico },
          { t: "Competência", f: (r) => mesNome(r.competencia) }, { t: "Vencimento", f: (r) => data(r.data_vencimento) },
          { t: "Valor", n: 1, f: (r) => brl(r.valor) }, { t: "Recebido", n: 1, f: (r) => brl(r.valor_recebido) },
          { t: "Atraso", n: 1, f: (r) => (r.dias_atraso ? `${r.dias_atraso} d` : "—") }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Card>
    </>
  );
}

function Pagar({ d }) {
  const [f, setF] = useState({ status: "", categoria: "", centro: "" });
  const linhas = useMemo(() => d.cp
    .filter((r) => (!f.status || r.status === f.status) && (!f.categoria || r.categoria === f.categoria) && (!f.centro || r.centro_custo === f.centro))
    .sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento)), [d, f]);
  return (
    <>
      <div className="filtros">
        <Filtro rotulo="Status" valor={f.status} opcoes={opc(d.cp, (r) => r.status)} onChange={(v) => setF({ ...f, status: v })} />
        <Filtro rotulo="Categoria" valor={f.categoria} opcoes={opc(d.cp, (r) => r.categoria)} onChange={(v) => setF({ ...f, categoria: v })} />
        <Filtro rotulo="Centro de custo" valor={f.centro} opcoes={opc(d.cp, (r) => r.centro_custo)} onChange={(v) => setF({ ...f, centro: v })} />
      </div>
      <div className="kpis">
        <Kpi titulo="Total lançado" valor={curto(soma(linhas, (r) => r.valor))} sub={`${linhas.length} lançamentos`} />
        <Kpi titulo="Pago" valor={curto(soma(linhas, (r) => r.valor_pago))} cor={VERDE} />
        <Kpi titulo="A vencer" valor={curto(soma(linhas.filter((r) => r.status === "A vencer"), (r) => r.valor))} />
        <Kpi titulo="Vencido" valor={curto(soma(linhas.filter((r) => r.status === "Vencido"), (r) => r.valor))} cor={VERM} />
      </div>
      <Card titulo="Gastos por categoria" largo>
        <TopBarras dados={ranking(linhas, "categoria", (r) => r.valor, 13)} cor={OURO} />
      </Card>
      <Card largo>
        <Tabela linhas={linhas} colunas={[
          { t: "PO", f: (r) => r.po }, { t: "NF", f: (r) => r.nf }, { t: "Fornecedor", f: (r) => r.fornecedor },
          { t: "Categoria", f: (r) => r.categoria }, { t: "Centro de custo", f: (r) => r.centro_custo },
          { t: "Vencimento", f: (r) => data(r.data_vencimento) }, { t: "Valor", n: 1, f: (r) => brl(r.valor) },
          { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Card>
    </>
  );
}

function Inadimplencia({ d }) {
  const abertos = d.rec.filter((r) => !["Recuperado", "Perda"].includes(r.status));
  const emAberto = soma(abertos, (r) => r.valor_original - r.valor_recuperado);
  const recuperado = soma(d.rec, (r) => r.valor_recuperado);
  const original = soma(d.rec, (r) => r.valor_original);
  const perdas = soma(d.rec.filter((r) => r.status === "Perda"), (r) => r.valor_original);
  const porEtapa = ranking(abertos, "etapa", (r) => r.valor_original - r.valor_recuperado, 10);
  const devedores = ranking(abertos, "cliente", (r) => r.valor_original - r.valor_recuperado, 10);
  return (
    <>
      <div className="kpis">
        <Kpi titulo="Em cobrança" valor={curto(emAberto)} sub={`${abertos.length} faturas`} cor={VERM} />
        <Kpi titulo="Recuperado" valor={curto(recuperado)} cor={VERDE} />
        <Kpi titulo="Taxa de recuperação" valor={`${((recuperado / original) * 100).toFixed(0)}%`} sub="do valor que entrou em cobrança" />
        <Kpi titulo="Baixado como perda" valor={curto(perdas)} />
      </div>
      <div className="grade">
        <Card titulo="Em aberto por etapa de cobrança"><TopBarras dados={porEtapa} cor={VERM} /></Card>
        <Card titulo="Maiores devedores"><TopBarras dados={devedores} cor={PRETO} /></Card>
      </div>
      <Card titulo="Carteira em recuperação" largo>
        <Tabela linhas={[...d.rec].sort((a, b) => b.data_entrada_cobranca.localeCompare(a.data_entrada_cobranca))} colunas={[
          { t: "Cliente", f: (r) => r.cliente }, { t: "Entrada em cobrança", f: (r) => data(r.data_entrada_cobranca) },
          { t: "Etapa", f: (r) => r.etapa }, { t: "Valor original", n: 1, f: (r) => brl(r.valor_original) },
          { t: "Recuperado", n: 1, f: (r) => brl(r.valor_recuperado) }, { t: "Status", f: (r) => <Status s={r.status} /> },
        ]} />
      </Card>
    </>
  );
}

function serieFluxo(fluxo) {
  const m = {};
  const ponto = (mes) => (m[mes] ??= { mes, nome: mesNome(mes) });
  fluxo.forEach((f) => { ponto(f.mes)[f.cenario] = Number(f.saldo_final); });
  const ult = fluxo.filter((f) => f.tipo === "Realizado").sort((a, b) => a.mes.localeCompare(b.mes)).at(-1);
  if (ult) ["Otimista", "Base", "Pessimista"].forEach((c) => { m[ult.mes][c] = Number(ult.saldo_final); }); // liga as linhas
  return Object.values(m).sort((a, b) => a.mes.localeCompare(b.mes));
}

function GraficoFluxo({ serie, altura = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={serie}><CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="nome" {...eixoX} /><YAxis {...eixoY} />
        <Tooltip {...dica} /><Legend /><ReferenceLine y={0} stroke={VERM} strokeDasharray="4 4" />
        <Line isAnimationActive={false} dataKey="Realizado" stroke={PRETO} strokeWidth={2.5} dot={false} />
        <Line isAnimationActive={false} dataKey="Otimista" stroke={VERDE} strokeDasharray="5 4" dot={false} />
        <Line isAnimationActive={false} dataKey="Base" stroke={OURO} strokeWidth={2.5} strokeDasharray="5 4" dot={false} />
        <Line isAnimationActive={false} dataKey="Pessimista" stroke={VERM} strokeDasharray="5 4" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function Fluxo({ d }) {
  const [cen, setCen] = useState("Base");
  const prev = d.fluxo.filter((f) => f.cenario === cen).sort((a, b) => a.mes.localeCompare(b.mes));
  const negativo = d.fluxo.filter((f) => f.tipo === "Previsto" && f.saldo_final < 0).sort((a, b) => a.mes.localeCompare(b.mes));
  return (
    <>
      {negativo.length > 0 && (
        <div className="alerta">⚠ No cenário <b>{negativo[0].cenario}</b>, o caixa fica negativo a partir de <b>{mesNome(negativo[0].mes)}</b>.
          Pesa a renovação anual de licenças (R$ 640 mil em 15/01/2027) somada à queda de receita.</div>
      )}
      <Card titulo="Saldo de caixa por cenário" largo><GraficoFluxo serie={serieFluxo(d.fluxo)} altura={340} /></Card>
      <div className="filtros">
        {["Otimista", "Base", "Pessimista"].map((c) => <button key={c} className={"pilula" + (c === cen ? " ativa" : "")} onClick={() => setCen(c)}>{c}</button>)}
      </div>
      <Card titulo={`Previsão mês a mês: cenário ${cen}`} largo>
        <Tabela linhas={prev} colunas={[
          { t: "Mês", f: (r) => mesNome(r.mes) }, { t: "Saldo inicial", n: 1, f: (r) => brl(r.saldo_inicial) },
          { t: "Entradas", n: 1, f: (r) => brl(r.entradas) }, { t: "Saídas", n: 1, f: (r) => brl(r.saidas) },
          { t: "Saldo final", n: 1, f: (r) => <b style={{ color: r.saldo_final < 0 ? VERM : PRETO }}>{brl(r.saldo_final)}</b> },
        ]} />
        <p className="nota">Premissas: Otimista (receita +5%, recupera 50% da cobrança, custos −2%) · Base (recupera 30%) · Pessimista (receita −10%, recupera 10%, custos +4%). Crescimento de 1,2% ao mês.</p>
      </Card>
    </>
  );
}
