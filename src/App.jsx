import { useState, useEffect, useMemo } from "react";

const CATEGORIAS = [
    "Relógios",
    "Óculos",
    "Carregadores",
    "Powerbanks",
    "Fones",
    "Cabos",
    "Outros",
];

const uid = () => Math.random().toString(36).slice(2, 10);

const brl = (n) =>
    (Number(n) || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });

export default function CeasarImports() {
    const [products, setProducts] = useState([]);
    const [movements, setMovements] = useState([]);
    const [loaded, setLoaded] = useState(false);
    const [tab, setTab] = useState("dashboard");
    const [toast, setToast] = useState(null);

    // ---- persistence (localStorage) ----
    useEffect(() => {
        try {
            const p = localStorage.getItem("ceasar:products");
            if (p) setProducts(JSON.parse(p));
        } catch (e) {}
        try {
            const m = localStorage.getItem("ceasar:movements");
            if (m) setMovements(JSON.parse(m));
        } catch (e) {}
        setLoaded(true);
    }, []);

    useEffect(() => {
        if (!loaded) return;
        localStorage.setItem("ceasar:products", JSON.stringify(products));
    }, [products, loaded]);

    useEffect(() => {
        if (!loaded) return;
        localStorage.setItem("ceasar:movements", JSON.stringify(movements));
    }, [movements, loaded]);

    const showToast = (msg, type = "ok") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 2600);
    };

    // ---- derived ----
    const valorEstoque = useMemo(
        () => products.reduce((s, p) => s + p.custo * p.estoque, 0),
        [products],
    );
    const itensEstoque = useMemo(
        () => products.reduce((s, p) => s + p.estoque, 0),
        [products],
    );
    const lucroTotal = useMemo(
        () =>
            movements
                .filter((m) => m.tipo === "saida")
                .reduce(
                    (s, m) => s + (m.valorUnit - m.custoUnit) * m.quantidade,
                    0,
                ),
        [movements],
    );
    const faturamentoTotal = useMemo(
        () =>
            movements
                .filter((m) => m.tipo === "saida")
                .reduce((s, m) => s + m.valorUnit * m.quantidade, 0),
        [movements],
    );
    const baixoEstoque = useMemo(
        () => products.filter((p) => p.estoque <= p.minimo),
        [products],
    );

    // ---- actions ----
    const addProduct = (data) => {
        setProducts((prev) => [
            ...prev,
            {
                id: uid(),
                nome: data.nome,
                categoria: data.categoria,
                custo: Number(data.custo),
                preco: Number(data.preco),
                estoque: Number(data.estoqueInicial) || 0,
                minimo: Number(data.minimo) || 2,
            },
        ]);
        showToast("Produto cadastrado");
    };

    const deleteProduct = (id) => {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        showToast("Produto removido", "warn");
    };

    const registerEntrada = ({ produtoId, quantidade, custoUnit, obs }) => {
        const qtd = Number(quantidade);
        if (!produtoId || !qtd || qtd <= 0)
            return showToast("Preencha produto e quantidade", "warn");
        setProducts((prev) =>
            prev.map((p) =>
                p.id === produtoId
                    ? {
                          ...p,
                          estoque: p.estoque + qtd,
                          custo: custoUnit ? Number(custoUnit) : p.custo,
                      }
                    : p,
            ),
        );
        setMovements((prev) => [
            {
                id: uid(),
                produtoId,
                tipo: "entrada",
                quantidade: qtd,
                valorUnit: custoUnit
                    ? Number(custoUnit)
                    : products.find((p) => p.id === produtoId)?.custo || 0,
                custoUnit: custoUnit
                    ? Number(custoUnit)
                    : products.find((p) => p.id === produtoId)?.custo || 0,
                obs,
                data: new Date().toISOString(),
            },
            ...prev,
        ]);
        showToast("Entrada registrada");
    };

    const registerSaida = ({ produtoId, quantidade, precoUnit, obs }) => {
        const qtd = Number(quantidade);
        const prod = products.find((p) => p.id === produtoId);
        if (!produtoId || !qtd || qtd <= 0)
            return showToast("Preencha produto e quantidade", "warn");
        if (!prod || prod.estoque < qtd)
            return showToast("Estoque insuficiente", "err");
        setProducts((prev) =>
            prev.map((p) =>
                p.id === produtoId ? { ...p, estoque: p.estoque - qtd } : p,
            ),
        );
        setMovements((prev) => [
            {
                id: uid(),
                produtoId,
                tipo: "saida",
                quantidade: qtd,
                valorUnit: precoUnit ? Number(precoUnit) : prod.preco,
                custoUnit: prod.custo,
                obs,
                data: new Date().toISOString(),
            },
            ...prev,
        ]);
        showToast("Saída registrada");
    };

    if (!loaded) {
        return (
            <div style={S.loadingWrap}>
                <div style={S.loadingText}>carregando ceasar imports…</div>
            </div>
        );
    }

    return (
        <div style={S.app}>
            <style>{`
        * { box-sizing: border-box; }
        input, select { font-family: inherit; }
        input:focus, select:focus { outline: none; border-color: #d97706 !important; }
        button { font-family: inherit; cursor: pointer; }
        ::placeholder { color: #6b6558; }
      `}</style>

            <Header
                itensEstoque={itensEstoque}
                baixoEstoque={baixoEstoque.length}
            />

            <nav style={S.tabs}>
                {[
                    ["dashboard", "Painel"],
                    ["produtos", "Produtos"],
                    ["entrada", "Entrada"],
                    ["saida", "Saída"],
                    ["historico", "Histórico"],
                    ["fechamento", "Fechamento de Caixa"],
                ].map(([key, label]) => (
                    <button
                        key={key}
                        onClick={() => setTab(key)}
                        style={{
                            ...S.tab,
                            ...(tab === key ? S.tabActive : {}),
                        }}
                    >
                        {label}
                    </button>
                ))}
            </nav>

            <main style={S.main}>
                {tab === "dashboard" && (
                    <Dashboard
                        valorEstoque={valorEstoque}
                        itensEstoque={itensEstoque}
                        lucroTotal={lucroTotal}
                        faturamentoTotal={faturamentoTotal}
                        baixoEstoque={baixoEstoque}
                        totalProdutos={products.length}
                    />
                )}
                {tab === "produtos" && (
                    <Produtos
                        products={products}
                        addProduct={addProduct}
                        deleteProduct={deleteProduct}
                    />
                )}
                {tab === "entrada" && (
                    <Movimento
                        tipo="entrada"
                        products={products}
                        onSubmit={registerEntrada}
                    />
                )}
                {tab === "saida" && (
                    <Movimento
                        tipo="saida"
                        products={products}
                        onSubmit={registerSaida}
                    />
                )}
                {tab === "historico" && (
                    <Historico movements={movements} products={products} />
                )}
                {tab === "fechamento" && (
                    <FechamentoCaixa movements={movements} />
                )}
            </main>

            {toast && (
                <div
                    style={{
                        ...S.toast,
                        borderColor:
                            toast.type === "err"
                                ? "#b91c1c"
                                : toast.type === "warn"
                                  ? "#b45309"
                                  : "#166534",
                        color:
                            toast.type === "err"
                                ? "#fca5a5"
                                : toast.type === "warn"
                                  ? "#fcd34d"
                                  : "#86efac",
                    }}
                >
                    {toast.msg}
                </div>
            )}
        </div>
    );
}

// ================= HEADER =================
function Header({ itensEstoque, baixoEstoque }) {
    return (
        <header style={S.header}>
            <div style={S.headerLeft}>
                <div style={S.stampBox}>CI</div>
                <div>
                    <div style={S.brand}>CEASAR IMPORTS</div>
                    <div style={S.brandSub}>
                        controle de estoque · manifesto de carga
                    </div>
                </div>
            </div>
            <div style={S.headerRight}>
                <div style={S.headerStat}>
                    <span style={S.headerStatNum}>{itensEstoque}</span>
                    <span style={S.headerStatLabel}>itens em estoque</span>
                </div>
                {baixoEstoque > 0 && (
                    <div style={{ ...S.headerStat, color: "#fca5a5" }}>
                        <span style={{ ...S.headerStatNum, color: "#fca5a5" }}>
                            {baixoEstoque}
                        </span>
                        <span style={S.headerStatLabel}>estoque baixo</span>
                    </div>
                )}
            </div>
        </header>
    );
}

// ================= DASHBOARD =================
function Dashboard({
    valorEstoque,
    itensEstoque,
    lucroTotal,
    faturamentoTotal,
    baixoEstoque,
    totalProdutos,
}) {
    return (
        <div>
            <div style={S.grid4}>
                <MetricCard
                    label="Valor em estoque (custo)"
                    value={brl(valorEstoque)}
                />
                <MetricCard
                    label="Faturamento (vendas)"
                    value={brl(faturamentoTotal)}
                    accent
                />
                <MetricCard
                    label="Lucro acumulado"
                    value={brl(lucroTotal)}
                    positive
                />
                <MetricCard
                    label="Produtos cadastrados"
                    value={totalProdutos}
                />
            </div>

            {baixoEstoque.length > 0 && (
                <div style={S.alertBox}>
                    <div style={S.alertTitle}>⚠ produtos com estoque baixo</div>
                    <div style={S.alertList}>
                        {baixoEstoque.map((p) => (
                            <div key={p.id} style={S.alertRow}>
                                <span>{p.nome}</span>
                                <span style={{ color: "#fca5a5" }}>
                                    {p.estoque} un. (mín. {p.minimo})
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {totalProdutos === 0 && (
                <div style={S.emptyState}>
                    Nenhum produto cadastrado ainda. Vá em <b>Produtos</b> para
                    começar seu inventário.
                </div>
            )}
        </div>
    );
}

function MetricCard({ label, value, accent, positive }) {
    return (
        <div style={S.card}>
            <div style={S.cardLabel}>{label}</div>
            <div
                style={{
                    ...S.cardValue,
                    color: positive
                        ? "#4ade80"
                        : accent
                          ? "#fbbf24"
                          : "#f5f0e6",
                }}
            >
                {value}
            </div>
        </div>
    );
}

// ================= PRODUTOS =================
function Produtos({ products, addProduct, deleteProduct }) {
    const [form, setForm] = useState({
        nome: "",
        categoria: CATEGORIAS[0],
        custo: "",
        preco: "",
        estoqueInicial: "",
        minimo: "2",
    });

    const submit = (e) => {
        e.preventDefault();
        if (!form.nome || !form.custo || !form.preco) return;
        addProduct(form);
        setForm({
            nome: "",
            categoria: CATEGORIAS[0],
            custo: "",
            preco: "",
            estoqueInicial: "",
            minimo: "2",
        });
    };

    return (
        <div>
            <form onSubmit={submit} style={S.formCard}>
                <div style={S.formTitle}>cadastrar produto</div>
                <div style={S.formGrid}>
                    <Field
                        label="Nome do produto"
                        style={{ gridColumn: "span 2" }}
                    >
                        <input
                            style={S.input}
                            placeholder="Ex: Relógio digital G-Shock preto"
                            value={form.nome}
                            onChange={(e) =>
                                setForm({ ...form, nome: e.target.value })
                            }
                        />
                    </Field>
                    <Field label="Categoria">
                        <select
                            style={S.input}
                            value={form.categoria}
                            onChange={(e) =>
                                setForm({ ...form, categoria: e.target.value })
                            }
                        >
                            {CATEGORIAS.map((c) => (
                                <option key={c}>{c}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Estoque inicial">
                        <input
                            style={S.input}
                            type="number"
                            min="0"
                            placeholder="0"
                            value={form.estoqueInicial}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    estoqueInicial: e.target.value,
                                })
                            }
                        />
                    </Field>
                    <Field label="Custo unitário (R$)">
                        <input
                            style={S.input}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0,00"
                            value={form.custo}
                            onChange={(e) =>
                                setForm({ ...form, custo: e.target.value })
                            }
                        />
                    </Field>
                    <Field label="Preço de venda (R$)">
                        <input
                            style={S.input}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0,00"
                            value={form.preco}
                            onChange={(e) =>
                                setForm({ ...form, preco: e.target.value })
                            }
                        />
                    </Field>
                    <Field label="Estoque mínimo (alerta)">
                        <input
                            style={S.input}
                            type="number"
                            min="0"
                            value={form.minimo}
                            onChange={(e) =>
                                setForm({ ...form, minimo: e.target.value })
                            }
                        />
                    </Field>
                </div>
                <button type="submit" style={S.btnPrimary}>
                    + cadastrar
                </button>
            </form>

            <div style={S.listTitle}>inventário ({products.length})</div>
            {products.length === 0 ? (
                <div style={S.emptyState}>Nenhum produto cadastrado.</div>
            ) : (
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead>
                            <tr>
                                <th style={S.th}>Produto</th>
                                <th style={S.th}>Categoria</th>
                                <th style={S.th}>Custo</th>
                                <th style={S.th}>Venda</th>
                                <th style={S.th}>Margem</th>
                                <th style={S.th}>Estoque</th>
                                <th style={S.th}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map((p) => {
                                const margem =
                                    p.custo > 0
                                        ? (
                                              ((p.preco - p.custo) / p.custo) *
                                              100
                                          ).toFixed(0)
                                        : "—";
                                const baixo = p.estoque <= p.minimo;
                                return (
                                    <tr key={p.id} style={S.tr}>
                                        <td style={S.td}>{p.nome}</td>
                                        <td
                                            style={{
                                                ...S.td,
                                                color: "#a8a293",
                                            }}
                                        >
                                            {p.categoria}
                                        </td>
                                        <td style={S.td}>{brl(p.custo)}</td>
                                        <td style={S.td}>{brl(p.preco)}</td>
                                        <td
                                            style={{
                                                ...S.td,
                                                color: "#fbbf24",
                                            }}
                                        >
                                            {margem}%
                                        </td>
                                        <td
                                            style={{
                                                ...S.td,
                                                color: baixo
                                                    ? "#fca5a5"
                                                    : "#f5f0e6",
                                                fontWeight: 600,
                                            }}
                                        >
                                            {p.estoque}
                                        </td>
                                        <td style={S.td}>
                                            <button
                                                style={S.btnGhostSmall}
                                                onClick={() =>
                                                    deleteProduct(p.id)
                                                }
                                            >
                                                remover
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function Field({ label, children, style }) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                ...style,
            }}
        >
            <label style={S.label}>{label}</label>
            {children}
        </div>
    );
}

// ================= MOVIMENTO (entrada/saida) =================
function Movimento({ tipo, products, onSubmit }) {
    const [produtoId, setProdutoId] = useState("");
    const [quantidade, setQuantidade] = useState("");
    const [valorUnit, setValorUnit] = useState("");
    const [obs, setObs] = useState("");

    const prod = products.find((p) => p.id === produtoId);
    const isEntrada = tipo === "entrada";

    const submit = (e) => {
        e.preventDefault();
        onSubmit(
            isEntrada
                ? { produtoId, quantidade, custoUnit: valorUnit, obs }
                : { produtoId, quantidade, precoUnit: valorUnit, obs },
        );
        setQuantidade("");
        setValorUnit("");
        setObs("");
    };

    if (products.length === 0) {
        return (
            <div style={S.emptyState}>
                Cadastre produtos primeiro na aba Produtos.
            </div>
        );
    }

    return (
        <form onSubmit={submit} style={S.formCard}>
            <div style={S.formTitle}>
                {isEntrada
                    ? "registrar entrada (compra / reposição)"
                    : "registrar saída (venda)"}
            </div>
            <div style={S.formGrid}>
                <Field label="Produto" style={{ gridColumn: "span 2" }}>
                    <select
                        style={S.input}
                        value={produtoId}
                        onChange={(e) => setProdutoId(e.target.value)}
                    >
                        <option value="">selecione um produto</option>
                        {products.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.nome} — estoque: {p.estoque}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Quantidade">
                    <input
                        style={S.input}
                        type="number"
                        min="1"
                        placeholder="0"
                        value={quantidade}
                        onChange={(e) => setQuantidade(e.target.value)}
                    />
                </Field>
                <Field
                    label={
                        isEntrada
                            ? "Custo unitário (opcional)"
                            : "Preço de venda (opcional)"
                    }
                >
                    <input
                        style={S.input}
                        type="number"
                        step="0.01"
                        placeholder={
                            prod
                                ? brl(isEntrada ? prod.custo : prod.preco)
                                      .replace("R$", "")
                                      .trim()
                                : "0,00"
                        }
                        value={valorUnit}
                        onChange={(e) => setValorUnit(e.target.value)}
                    />
                </Field>
                <Field label="Observação" style={{ gridColumn: "span 2" }}>
                    <input
                        style={S.input}
                        placeholder={
                            isEntrada
                                ? "Ex: fornecedor, nota fiscal..."
                                : "Ex: cliente, WhatsApp..."
                        }
                        value={obs}
                        onChange={(e) => setObs(e.target.value)}
                    />
                </Field>
            </div>
            {prod && !isEntrada && (
                <div style={S.hint}>
                    estoque atual: <b>{prod.estoque}</b> · preço padrão:{" "}
                    <b>{brl(prod.preco)}</b>
                </div>
            )}
            <button
                type="submit"
                style={{
                    ...S.btnPrimary,
                    background: isEntrada ? "#166534" : "#b45309",
                }}
            >
                {isEntrada ? "↓ confirmar entrada" : "↑ confirmar saída"}
            </button>
        </form>
    );
}

// ================= HISTORICO =================
function Historico({ movements, products }) {
    const [filtro, setFiltro] = useState("todos");

    const nomeProduto = (id) =>
        products.find((p) => p.id === id)?.nome || "(produto removido)";

    const list = movements.filter((m) =>
        filtro === "todos" ? true : m.tipo === filtro,
    );

    return (
        <div>
            <div style={S.filterRow}>
                {["todos", "entrada", "saida"].map((f) => (
                    <button
                        key={f}
                        onClick={() => setFiltro(f)}
                        style={{
                            ...S.filterBtn,
                            ...(filtro === f ? S.filterBtnActive : {}),
                        }}
                    >
                        {f === "todos"
                            ? "todos"
                            : f === "entrada"
                              ? "entradas"
                              : "saídas"}
                    </button>
                ))}
            </div>

            {list.length === 0 ? (
                <div style={S.emptyState}>
                    Nenhuma movimentação registrada ainda.
                </div>
            ) : (
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead>
                            <tr>
                                <th style={S.th}>Data</th>
                                <th style={S.th}>Tipo</th>
                                <th style={S.th}>Produto</th>
                                <th style={S.th}>Qtd</th>
                                <th style={S.th}>Valor unit.</th>
                                <th style={S.th}>Total</th>
                                <th style={S.th}>Obs</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.map((m) => (
                                <tr key={m.id} style={S.tr}>
                                    <td style={{ ...S.td, color: "#a8a293" }}>
                                        {new Date(m.data).toLocaleDateString(
                                            "pt-BR",
                                        )}
                                    </td>
                                    <td style={S.td}>
                                        <span
                                            style={{
                                                ...S.badge,
                                                background:
                                                    m.tipo === "entrada"
                                                        ? "#14532d"
                                                        : "#78350f",
                                                color:
                                                    m.tipo === "entrada"
                                                        ? "#86efac"
                                                        : "#fcd34d",
                                            }}
                                        >
                                            {m.tipo === "entrada"
                                                ? "entrada"
                                                : "saída"}
                                        </span>
                                    </td>
                                    <td style={S.td}>
                                        {nomeProduto(m.produtoId)}
                                    </td>
                                    <td style={S.td}>{m.quantidade}</td>
                                    <td style={S.td}>{brl(m.valorUnit)}</td>
                                    <td style={{ ...S.td, fontWeight: 600 }}>
                                        {brl(m.valorUnit * m.quantidade)}
                                    </td>
                                    <td style={{ ...S.td, color: "#a8a293" }}>
                                        {m.obs || "—"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// ================= FECHAMENTO DE CAIXA =================
const pad2 = (n) => String(n).padStart(2, "0");
const dayKey = (d) =>
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const MESES = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
];

function resumoDe(movs) {
    const entradas = movs.filter((m) => m.tipo === "entrada");
    const saidas = movs.filter((m) => m.tipo === "saida");
    const valorEntradas = entradas.reduce(
        (s, m) => s + m.valorUnit * m.quantidade,
        0,
    );
    const faturamento = saidas.reduce(
        (s, m) => s + m.valorUnit * m.quantidade,
        0,
    );
    const custoVendido = saidas.reduce(
        (s, m) => s + m.custoUnit * m.quantidade,
        0,
    );
    const lucro = faturamento - custoVendido;
    return {
        qtdEntradas: entradas.length,
        qtdSaidas: saidas.length,
        valorEntradas,
        faturamento,
        lucro,
        saldo: faturamento - valorEntradas,
    };
}

function FechamentoCaixa({ movements }) {
    const [modo, setModo] = useState("diario");

    return (
        <div>
            <div style={S.filterRow}>
                {[
                    ["diario", "Diário"],
                    ["quinzenal", "Quinzenal (15 dias)"],
                    ["mensal", "Mensal (todos os meses)"],
                ].map(([key, label]) => (
                    <button
                        key={key}
                        onClick={() => setModo(key)}
                        style={{
                            ...S.filterBtn,
                            ...(modo === key ? S.filterBtnActive : {}),
                        }}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {modo === "diario" && <FechamentoDiario movements={movements} />}
            {modo === "quinzenal" && (
                <FechamentoQuinzenal movements={movements} />
            )}
            {modo === "mensal" && <FechamentoMensal movements={movements} />}
        </div>
    );
}

function ResumoCards({ resumo }) {
    return (
        <div style={S.grid4}>
            <MetricCard
                label="Compras (entradas)"
                value={brl(resumo.valorEntradas)}
            />
            <MetricCard
                label="Faturamento (vendas)"
                value={brl(resumo.faturamento)}
                accent
            />
            <MetricCard
                label="Lucro do período"
                value={brl(resumo.lucro)}
                positive
            />
            <MetricCard
                label="Saldo de caixa"
                value={brl(resumo.saldo)}
                positive={resumo.saldo >= 0}
            />
        </div>
    );
}

function FechamentoDiario({ movements }) {
    const [data, setData] = useState(() => dayKey(new Date()));

    const doDia = useMemo(
        () => movements.filter((m) => dayKey(new Date(m.data)) === data),
        [movements, data],
    );
    const resumo = useMemo(() => resumoDe(doDia), [doDia]);

    return (
        <div>
            <div style={S.formCard}>
                <div style={S.formTitle}>selecionar dia</div>
                <input
                    type="date"
                    style={{ ...S.input, maxWidth: 200 }}
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                />
            </div>

            <ResumoCards resumo={resumo} />

            <div style={S.listTitle}>movimentações do dia ({doDia.length})</div>
            {doDia.length === 0 ? (
                <div style={S.emptyState}>Nenhuma movimentação nesse dia.</div>
            ) : (
                <MovList movs={doDia} />
            )}
        </div>
    );
}

function FechamentoQuinzenal({ movements }) {
    // agrupa por mês, cada mês dividido em 1ª quinzena (1-15) e 2ª quinzena (16-fim)
    const grupos = useMemo(() => {
        const map = {};
        movements.forEach((m) => {
            const d = new Date(m.data);
            const mk = monthKey(d);
            const q = d.getDate() <= 15 ? 1 : 2;
            const key = `${mk}-q${q}`;
            if (!map[key]) {
                map[key] = {
                    mk,
                    q,
                    ano: d.getFullYear(),
                    mes: d.getMonth(),
                    movs: [],
                };
            }
            map[key].movs.push(m);
        });
        return Object.values(map).sort((a, b) =>
            a.mk + a.q < b.mk + b.q ? 1 : -1,
        );
    }, [movements]);

    if (grupos.length === 0) {
        return (
            <div style={S.emptyState}>
                Nenhuma movimentação registrada ainda.
            </div>
        );
    }

    return (
        <div>
            {grupos.map((g) => {
                const resumo = resumoDe(g.movs);
                const label = `${MESES[g.mes]}/${g.ano} — ${g.q === 1 ? "1ª quinzena (1 a 15)" : "2ª quinzena (16 ao fim)"}`;
                return (
                    <div key={g.mk + g.q} style={S.formCard}>
                        <div style={S.formTitle}>{label}</div>
                        <ResumoCards resumo={resumo} />
                        <div style={{ fontSize: 12, color: "#a8a293" }}>
                            {resumo.qtdEntradas} entrada(s) · {resumo.qtdSaidas}{" "}
                            venda(s)
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function FechamentoMensal({ movements }) {
    const grupos = useMemo(() => {
        const map = {};
        movements.forEach((m) => {
            const d = new Date(m.data);
            const mk = monthKey(d);
            if (!map[mk])
                map[mk] = {
                    mk,
                    ano: d.getFullYear(),
                    mes: d.getMonth(),
                    movs: [],
                };
            map[mk].movs.push(m);
        });
        return Object.values(map).sort((a, b) => (a.mk < b.mk ? 1 : -1));
    }, [movements]);

    if (grupos.length === 0) {
        return (
            <div style={S.emptyState}>
                Nenhuma movimentação registrada ainda.
            </div>
        );
    }

    return (
        <div>
            <div style={S.listTitle}>fechamento por mês ({grupos.length})</div>
            <div style={S.tableWrap}>
                <table style={S.table}>
                    <thead>
                        <tr>
                            <th style={S.th}>Mês</th>
                            <th style={S.th}>Compras</th>
                            <th style={S.th}>Faturamento</th>
                            <th style={S.th}>Lucro</th>
                            <th style={S.th}>Saldo</th>
                            <th style={S.th}>Vendas</th>
                        </tr>
                    </thead>
                    <tbody>
                        {grupos.map((g) => {
                            const resumo = resumoDe(g.movs);
                            return (
                                <tr key={g.mk} style={S.tr}>
                                    <td style={{ ...S.td, fontWeight: 600 }}>
                                        {MESES[g.mes]}/{g.ano}
                                    </td>
                                    <td style={S.td}>
                                        {brl(resumo.valorEntradas)}
                                    </td>
                                    <td style={S.td}>
                                        {brl(resumo.faturamento)}
                                    </td>
                                    <td style={{ ...S.td, color: "#4ade80" }}>
                                        {brl(resumo.lucro)}
                                    </td>
                                    <td
                                        style={{
                                            ...S.td,
                                            color:
                                                resumo.saldo >= 0
                                                    ? "#4ade80"
                                                    : "#fca5a5",
                                        }}
                                    >
                                        {brl(resumo.saldo)}
                                    </td>
                                    <td style={S.td}>{resumo.qtdSaidas}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function MovList({ movs }) {
    return (
        <div style={S.tableWrap}>
            <table style={S.table}>
                <thead>
                    <tr>
                        <th style={S.th}>Hora</th>
                        <th style={S.th}>Tipo</th>
                        <th style={S.th}>Qtd</th>
                        <th style={S.th}>Valor unit.</th>
                        <th style={S.th}>Total</th>
                        <th style={S.th}>Obs</th>
                    </tr>
                </thead>
                <tbody>
                    {movs.map((m) => (
                        <tr key={m.id} style={S.tr}>
                            <td style={{ ...S.td, color: "#a8a293" }}>
                                {new Date(m.data).toLocaleTimeString("pt-BR", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </td>
                            <td style={S.td}>
                                <span
                                    style={{
                                        ...S.badge,
                                        background:
                                            m.tipo === "entrada"
                                                ? "#14532d"
                                                : "#78350f",
                                        color:
                                            m.tipo === "entrada"
                                                ? "#86efac"
                                                : "#fcd34d",
                                    }}
                                >
                                    {m.tipo === "entrada" ? "entrada" : "saída"}
                                </span>
                            </td>
                            <td style={S.td}>{m.quantidade}</td>
                            <td style={S.td}>{brl(m.valorUnit)}</td>
                            <td style={{ ...S.td, fontWeight: 600 }}>
                                {brl(m.valorUnit * m.quantidade)}
                            </td>
                            <td style={{ ...S.td, color: "#a8a293" }}>
                                {m.obs || "—"}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ================= STYLES =================
const S = {
    app: {
        fontFamily: "'Courier New', ui-monospace, monospace",
        background: "#161310",
        color: "#f5f0e6",
        minHeight: "100vh",
        padding: 0,
    },
    loadingWrap: {
        background: "#161310",
        minHeight: "300px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },
    loadingText: { color: "#a8a293", fontFamily: "monospace" },

    header: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "20px 24px",
        borderBottom: "2px dashed #4a3f2f",
        background: "#1c1814",
    },
    headerLeft: { display: "flex", alignItems: "center", gap: 14 },
    stampBox: {
        width: 44,
        height: 44,
        border: "2px solid #d97706",
        color: "#d97706",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: 15,
        transform: "rotate(-4deg)",
        borderRadius: 4,
        letterSpacing: 1,
    },
    brand: { fontSize: 19, fontWeight: 700, letterSpacing: 2 },
    brandSub: {
        fontSize: 11,
        color: "#a8a293",
        letterSpacing: 0.5,
        marginTop: 2,
    },
    headerRight: { display: "flex", gap: 24 },
    headerStat: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
    },
    headerStatNum: { fontSize: 20, fontWeight: 700, color: "#fbbf24" },
    headerStatLabel: { fontSize: 10, color: "#a8a293", letterSpacing: 0.5 },

    tabs: {
        display: "flex",
        gap: 2,
        padding: "0 24px",
        borderBottom: "1px solid #33291d",
        background: "#1c1814",
        overflowX: "auto",
    },
    tab: {
        background: "transparent",
        border: "none",
        color: "#a8a293",
        padding: "12px 16px",
        fontSize: 12.5,
        letterSpacing: 0.5,
        textTransform: "uppercase",
        borderBottom: "2px solid transparent",
        whiteSpace: "nowrap",
    },
    tabActive: { color: "#fbbf24", borderBottom: "2px solid #d97706" },

    main: { padding: 24, maxWidth: 900, margin: "0 auto" },

    grid4: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: 12,
        marginBottom: 20,
    },
    card: {
        background: "#211c16",
        border: "1px solid #3a3020",
        borderRadius: 6,
        padding: "14px 16px",
    },
    cardLabel: {
        fontSize: 11,
        color: "#a8a293",
        marginBottom: 8,
        letterSpacing: 0.3,
    },
    cardValue: { fontSize: 22, fontWeight: 700 },

    alertBox: {
        border: "1px solid #7f1d1d",
        background: "#2a1414",
        borderRadius: 6,
        padding: "14px 16px",
        marginBottom: 20,
    },
    alertTitle: {
        color: "#fca5a5",
        fontSize: 12.5,
        marginBottom: 8,
        letterSpacing: 0.5,
    },
    alertList: { display: "flex", flexDirection: "column", gap: 4 },
    alertRow: {
        display: "flex",
        justifyContent: "space-between",
        fontSize: 13,
    },

    emptyState: {
        color: "#a8a293",
        fontSize: 13,
        padding: "24px 16px",
        textAlign: "center",
        border: "1px dashed #3a3020",
        borderRadius: 6,
    },

    formCard: {
        background: "#211c16",
        border: "1px solid #3a3020",
        borderRadius: 6,
        padding: 18,
        marginBottom: 24,
    },
    formTitle: {
        fontSize: 12,
        color: "#fbbf24",
        letterSpacing: 1,
        textTransform: "uppercase",
        marginBottom: 14,
    },
    formGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: 12,
        marginBottom: 14,
    },
    label: {
        fontSize: 10.5,
        color: "#a8a293",
        letterSpacing: 0.4,
        textTransform: "uppercase",
    },
    input: {
        background: "#161310",
        border: "1px solid #4a3f2f",
        borderRadius: 4,
        color: "#f5f0e6",
        padding: "9px 10px",
        fontSize: 13.5,
        width: "100%",
    },
    hint: { fontSize: 12, color: "#a8a293", marginBottom: 12 },

    btnPrimary: {
        background: "#166534",
        border: "none",
        color: "#f5f0e6",
        padding: "10px 18px",
        borderRadius: 4,
        fontSize: 12.5,
        letterSpacing: 0.5,
        textTransform: "uppercase",
        fontWeight: 700,
    },
    btnGhostSmall: {
        background: "transparent",
        border: "1px solid #4a3f2f",
        color: "#a8a293",
        padding: "4px 10px",
        borderRadius: 4,
        fontSize: 11,
    },

    listTitle: {
        fontSize: 12,
        color: "#fbbf24",
        letterSpacing: 1,
        textTransform: "uppercase",
        marginBottom: 10,
    },
    tableWrap: {
        overflowX: "auto",
        border: "1px solid #3a3020",
        borderRadius: 6,
    },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
    th: {
        textAlign: "left",
        padding: "10px 12px",
        color: "#a8a293",
        fontSize: 10.5,
        letterSpacing: 0.5,
        textTransform: "uppercase",
        borderBottom: "1px solid #3a3020",
        background: "#1c1814",
    },
    tr: { borderBottom: "1px solid #2a2318" },
    td: { padding: "10px 12px", color: "#f5f0e6" },

    badge: {
        padding: "2px 8px",
        borderRadius: 3,
        fontSize: 10.5,
        letterSpacing: 0.3,
        textTransform: "uppercase",
    },

    filterRow: { display: "flex", gap: 8, marginBottom: 16 },
    filterBtn: {
        background: "transparent",
        border: "1px solid #4a3f2f",
        color: "#a8a293",
        padding: "6px 14px",
        borderRadius: 4,
        fontSize: 11.5,
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    filterBtnActive: {
        background: "#3a3020",
        color: "#fbbf24",
        borderColor: "#d97706",
    },

    toast: {
        position: "fixed",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        background: "#1c1814",
        border: "1px solid",
        padding: "10px 18px",
        borderRadius: 6,
        fontSize: 12.5,
    },
};
