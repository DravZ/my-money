"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { calculateBudgetPercentage, calculateTotals, formatCurrency, getBudgetMessage } from "@/lib/finance-utils";
import { STORAGE_KEYS } from "@/lib/storage";
import { useFinance } from "@/hooks/useFinance";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { useNotifications } from "@/hooks/useNotifications";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

type Toast = { id: number; type: "success" | "warning" | "error" | "info"; message: string };
type DialogMode = "income" | "expense" | "budget" | null;

const categories = [
  "Alimentación",
  "Transporte",
  "Educación",
  "Materiales escolares",
  "Entretenimiento",
  "Salud",
  "Servicios",
  "Otros",
];

function Icon({ name, size = 20 }: { name: "plus" | "minus" | "wallet" | "bell" | "download" | "gear" | "trash" | "close"; size?: number }) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    minus: <path d="M5 12h14" />,
    wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a3 3 0 0 1 3 3v10H6.5A2.5 2.5 0 0 1 4 15.5z" /><path d="M4 8h14a2 2 0 0 1 2 2v3h-4a3 3 0 0 0 0 6h4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></>,
    trash: <><path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6M10 10v7M14 10v7" /></>,
    close: <path d="M6 6l12 12M18 6L6 18" />,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function Home() {
  const finance = useFinance();
  const isOnline = useOnlineStatus();
  const installPrompt = useInstallPrompt();
  const totals = useMemo(() => calculateTotals(finance.movements), [finance.movements]);
  const percentage = calculateBudgetPercentage(totals.expense, finance.budget);
  const notifications = useNotifications(percentage, totals.expense, finance.budget);
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Otros");
  const [budgetInput, setBudgetInput] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const toastId = useRef(0);

  const showToast = useCallback((type: Toast["type"], message: string) => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((current) => [...current, { id, type, message }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3000);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js").catch(() => {
        showToast("error", "No se pudo registrar el service worker. Las alertas nativas no estarán disponibles.");
      });
    }
  }, [showToast]);

  useEffect(() => {
    if (notifications.error) showToast("error", notifications.error);
  }, [notifications.error, showToast]);

  const openBudget = () => {
    setBudgetInput(finance.budget.toFixed(2));
    setDialog("budget");
  };

  const openMovement = (mode: "income" | "expense") => {
    setConcept("");
    setAmount("");
    setCategory("Otros");
    setDialog(mode);
  };

  const submitMovement = (event: FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!concept.trim()) {
      showToast("error", "Ingresa un concepto.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast("error", "El monto debe ser mayor a cero.");
      return;
    }
    const success = finance.addMovement({
      concept: concept.trim(),
      amount: numericAmount,
      type: dialog === "income" ? "income" : "expense",
      category,
    });
    if (!success) {
      showToast("error", "No se pudo guardar en el dispositivo.");
      return;
    }
    showToast("success", dialog === "income" ? "Ingreso registrado." : "Gasto registrado.");
    setDialog(null);
  };

  const submitBudget = (event: FormEvent) => {
    event.preventDefault();
    const numericBudget = Number(budgetInput);
    if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
      showToast("error", "El presupuesto debe ser mayor a cero.");
      return;
    }
    const success = finance.updateBudget(numericBudget);
    if (!success) {
      showToast("error", "No se pudo guardar el presupuesto.");
      return;
    }
    window.localStorage.removeItem(STORAGE_KEYS.budgetAlert);
    showToast("success", "Presupuesto actualizado.");
    setDialog(null);
  };

  const removeMovement = (id: string) => {
    if (finance.deleteMovement(id)) showToast("success", "Movimiento eliminado.");
    else showToast("error", "No se pudo eliminar el movimiento.");
  };

  const enableNotifications = async () => {
    const result = await notifications.enableNotifications();
    if (result === "granted") showToast("success", "Notificaciones activadas.");
    else if (result === "denied") showToast("warning", "Las notificaciones fueron denegadas.");
    else if (result === "unsupported") showToast("info", "Este navegador no admite las notificaciones configuradas.");
    else showToast("error", "Se concedió el permiso, pero no se pudo mostrar la notificación. Revisa la configuración del navegador.");
  };

  const handleInstall = async () => {
    if (installPrompt.canInstall) {
      await installPrompt.install();
    } else {
      setShowInstallHelp(true);
    }
  };

  const progressWidth = `${percentage}%`;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Image src="/images/icos/icon-96x96.png" alt="" width={44} height={44} className="brand-logo" />
          <div>
            <p>Mi cartera</p>
            <h1>Mi Bolsillo</h1>
          </div>
        </div>
        <div className="header-actions">
          <div className={`status ${isOnline ? "online" : "offline"}`}>
            <span />
            {isOnline ? "Online" : "Offline"}
          </div>
          <button className="icon-button" type="button" aria-label="Configurar presupuesto" onClick={openBudget}>
            <Icon name="gear" />
          </button>
        </div>
      </header>

      <section className="dashboard">
        <section className="balance-card">
          <div>
            <p className="eyebrow">Saldo disponible</p>
            <h2>{formatCurrency(totals.balance)}</h2>
          </div>
          <div className="wallet-mark"><Icon name="wallet" size={28} /></div>
        </section>

        <section className="summary-grid" aria-label="Resumen financiero">
          <article className="summary-card income">
            <span className="summary-icon"><Icon name="plus" /></span>
            <div><p>Ingresos</p><strong>{formatCurrency(totals.income)}</strong></div>
          </article>
          <article className="summary-card expense">
            <span className="summary-icon"><Icon name="minus" /></span>
            <div><p>Gastos</p><strong>{formatCurrency(totals.expense)}</strong></div>
          </article>
          <article className="summary-card budget">
            <span className="summary-icon"><Icon name="wallet" /></span>
            <div><p>Presupuesto</p><strong>{formatCurrency(finance.budget)}</strong></div>
          </article>
        </section>

        <section className="budget-card">
          <div className="section-heading">
            <div><p className="eyebrow">Control mensual</p><h3>Presupuesto</h3></div>
            <strong className="percentage">{percentage.toFixed(0)}%</strong>
          </div>
          <div className="progress-track">
            <div className={`progress-bar ${percentage >= 100 ? "danger" : percentage >= 80 ? "warning" : ""}`} style={{ width: progressWidth }} />
          </div>
          <div className="budget-copy">
            <span>{getBudgetMessage(percentage)}</span>
            <span>{formatCurrency(totals.expense)} de {formatCurrency(finance.budget)}</span>
          </div>
          <div className="budget-copy budget-remaining">
            <span>{totals.expense > finance.budget ? "Excedido por" : "Disponible"}</span>
            <span>{formatCurrency(Math.abs(finance.budget - totals.expense))}</span>
          </div>
        </section>

        <section className="actions" aria-label="Acciones principales">
          <button type="button" className="action primary" onClick={() => openMovement("income")}><span><Icon name="plus" /></span><b>Agregar ingreso</b></button>
          <button type="button" className="action danger" onClick={() => openMovement("expense")}><span><Icon name="minus" /></span><b>Agregar gasto</b></button>
          <button type="button" className="action" onClick={openBudget}><span><Icon name="wallet" /></span><b>Presupuesto</b></button>
          <button type="button" className="action" onClick={enableNotifications}><span><Icon name="bell" /></span><b>Activar alertas</b></button>
        </section>

        {!installPrompt.isInstalled && (
          <button type="button" className="install-button" onClick={handleInstall}>
            <Icon name="download" /> {installPrompt.canInstall ? "Instalar Mi Bolsillo" : "Cómo instalar la app"}
          </button>
        )}

        {showInstallHelp && (
          <div className="install-help">En iPhone o iPad: abre Compartir y elige “Agregar a inicio”. En Chrome: usa el menú de navegador y elige “Instalar aplicación”.</div>
        )}

        <section className="movements">
          <div className="section-heading">
            <div><p className="eyebrow">Actividad</p><h3>Movimientos recientes</h3></div>
          </div>
          {!finance.hydrated ? (
            <div className="empty-state">Cargando movimientos...</div>
          ) : finance.movements.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="wallet" size={28} /></span>
              <h4>Aún no hay movimientos</h4>
              <p>Registra tu primer ingreso o gasto.</p>
            </div>
          ) : (
            <div className="movement-list">
              {finance.movements.map((movement) => (
                <article className="movement" key={movement.id}>
                  <span className={`movement-icon ${movement.type}`}>
                    <Icon name={movement.type === "income" ? "plus" : "minus"} />
                  </span>
                  <div className="movement-info">
                    <strong>{movement.concept}</strong>
                    <p>{movement.category} · {new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(new Date(movement.date))}</p>
                  </div>
                  <strong className={`movement-amount ${movement.type}`}>
                    {movement.type === "income" ? "+" : "-"}{formatCurrency(movement.amount)}
                  </strong>
                  <button type="button" className="delete-button" aria-label={`Eliminar ${movement.concept}`} onClick={() => removeMovement(movement.id)}>
                    <Icon name="trash" size={17} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>

      {dialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <div className="modal-heading">
              <h3 id="dialog-title">{dialog === "budget" ? "Configurar presupuesto" : dialog === "income" ? "Nuevo ingreso" : "Nuevo gasto"}</h3>
              <button type="button" className="icon-button" aria-label="Cerrar" onClick={() => setDialog(null)}><Icon name="close" /></button>
            </div>
            {dialog === "budget" ? (
              <form onSubmit={submitBudget}>
                <label>Límite de presupuesto
                  <div className="input-with-prefix"><span>$</span><input type="number" min="0.01" step="0.01" value={budgetInput} onChange={(event) => setBudgetInput(event.target.value)} placeholder="2000.00" autoFocus /></div>
                </label>
                <button className="submit-button" type="submit">Guardar presupuesto</button>
              </form>
            ) : (
              <form onSubmit={submitMovement}>
                <label>Concepto
                  <input type="text" value={concept} onChange={(event) => setConcept(event.target.value)} placeholder="Ej. Supermercado" autoFocus />
                </label>
                <label>Monto
                  <div className="input-with-prefix"><span>$</span><input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></div>
                </label>
                <label>Categoría
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    {categories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button className={`submit-button ${dialog === "expense" ? "expense" : ""}`} type="submit">
                  Registrar {dialog === "income" ? "ingreso" : "gasto"}
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      <div className="toast-region" aria-live="polite">
        {toasts.map((toast) => (
          <div className={`toast ${toast.type}`} key={toast.id}>
            <span>{toast.message}</span>
            <button type="button" aria-label="Cerrar notificación" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}><Icon name="close" size={16} /></button>
          </div>
        ))}
      </div>
    </main>
  );
}
