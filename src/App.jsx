import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Factory,
  LogIn,
  Moon,
  Pencil,
  Settings,
  Sun,
  Sunset,
  CheckCircle2,
  PackageCheck,
  Trash2,
} from "lucide-react";

const MACHINE_OPTIONS = ["DF6 No. 1", "DF6 No. 2"];
const SHIFT_OPTIONS = [
  { id: "de", label: "Délelőtt", icon: Sun },
  { id: "du", label: "Délután", icon: Sunset },
  { id: "ej", label: "Éjszaka", icon: Moon },
];

const initialItems = [
  {
    id: "1",
    product: "Mono filter 7.72 x 108 mm",
    lot: "LOT-2026-001",
    po: "PO-45001",
    machine: "DF6 No. 1",
    palletsTarget: 76,
    completedPallets: 31,
    partialBoxes: 12,
    closed: false,
  },
  {
    id: "2",
    product: "Mono filter 7.72 x 108 mm",
    lot: "LOT-2026-002",
    po: "PO-45002",
    machine: "DF6 No. 2",
    palletsTarget: 76,
    completedPallets: 76,
    partialBoxes: 0,
    closed: true,
    closedAt: "2026. 03. 27. 12:30",
  },
];

const initialReports = [
  {
    id: "r1",
    itemId: "1",
    itemName: "Mono filter 7.72 x 108 mm",
    lot: "LOT-2026-001",
    po: "PO-45001",
    machine: "DF6 No. 1",
    shift: "Délelőtt",
    operator: "",
    completedPallets: 31,
    partialBoxes: 12,
    totalBoxes: 31 * 30 + 12,
    createdAt: "2026. 03. 27. 08:15",
  },
];

function nowText() {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function todayText() {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function parseWholeNumber(value) {
  if (value.trim() === "") return 0;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return parsed;
}

function validateShiftCloseInput({ input, currentPartialBoxes, boxesPerPallet }) {
  const parsed = parseWholeNumber(input);
  if (parsed === null) return "Egész számot adj meg.";
  if (parsed < 0) return "Negatív szám nem adható meg.";
  if (parsed >= boxesPerPallet) {
    return `Egy raklapon legfeljebb ${boxesPerPallet - 1} doboz lehet félkészen.`;
  }
  if (currentPartialBoxes + parsed > boxesPerPallet) {
    return `Túl sok doboz. Ehhez a raklaphoz már csak ${boxesPerPallet - currentPartialBoxes} doboz adható.`;
  }
  return null;
}

function canFinishPartialPallet(item, input, boxesPerPallet) {
  if (!item || item.closed) return false;
  if (item.partialBoxes <= 0) return false;
  const parsed = parseWholeNumber(input);
  if (parsed === null || parsed < 0) return false;
  if (item.completedPallets >= item.palletsTarget) return false;
  return item.partialBoxes + parsed === boxesPerPallet;
}

function canCloseFullPallet(item) {
  if (!item) return false;
  if (item.closed) return false;
  if (item.partialBoxes > 0) return false;
  return item.completedPallets < item.palletsTarget;
}

function runTests() {
  console.assert(parseWholeNumber("") === 0, "Empty input should be 0");
  console.assert(parseWholeNumber("4") === 4, "Whole number should parse");
  console.assert(parseWholeNumber("4.5") === null, "Decimal should be invalid");
  console.assert(
    validateShiftCloseInput({ input: "26", currentPartialBoxes: 18, boxesPerPallet: 30 }) !== null,
    "Too many boxes should be rejected"
  );
  console.assert(
    validateShiftCloseInput({ input: "34", currentPartialBoxes: 0, boxesPerPallet: 30 }) !== null,
    "34 boxes should be rejected"
  );
  console.assert(
    validateShiftCloseInput({ input: "4", currentPartialBoxes: 12, boxesPerPallet: 30 }) === null,
    "4 more boxes after 12 should be valid"
  );
  console.assert(canFinishPartialPallet(initialItems[0], "18", 30) === true, "12 + 18 should close pallet");
}

runTests();

function Panel({ children, style = {} }) {
  return <div style={{ ...styles.panel, ...style }}>{children}</div>;
}

function FieldLabel({ children }) {
  return <label style={styles.fieldLabel}>{children}</label>;
}

function TextInput(props) {
  return <input {...props} style={{ ...styles.input, ...(props.style || {}) }} />;
}

function SelectInput(props) {
  return <select {...props} style={{ ...styles.input, ...(props.style || {}) }} />;
}

function ActionButton({ children, variant = "dark", disabled = false, style = {}, ...props }) {
  const variantStyle = variant === "danger" ? styles.buttonDanger : styles.buttonDark;
  return (
    <button
      {...props}
      disabled={disabled}
      style={{
        ...styles.button,
        ...variantStyle,
        ...(disabled ? styles.buttonDisabled : {}),
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export default function ProfilterRaklapApp() {
  const [loggedInShift, setLoggedInShift] = useState("");
  const [operatorName, setOperatorName] = useState("");
  const [boxesPerPallet, setBoxesPerPallet] = useState(30);
  const [activeTab, setActiveTab] = useState("packing");
  const [reportView, setReportView] = useState("shift");
  const [reportMachineFilter, setReportMachineFilter] = useState("all");
  const [items, setItems] = useState(initialItems);
  const [activeItemId, setActiveItemId] = useState(initialItems.find((item) => !item.closed)?.id || initialItems[0]?.id || "");
  const [partialInput, setPartialInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedShiftReportId, setSelectedShiftReportId] = useState("");
  const [selectedItemReportId, setSelectedItemReportId] = useState("");
  const [newItem, setNewItem] = useState({
    product: "",
    lot: "",
    po: "",
    machine: "DF6 No. 1",
    palletsTarget: 76,
  });
  const [shiftReports, setShiftReports] = useState(initialReports);

  const activeItem = useMemo(() => items.find((item) => item.id === activeItemId) || null, [items, activeItemId]);
  const openItems = useMemo(() => items.filter((item) => !item.closed), [items]);
  const closedItems = useMemo(() => items.filter((item) => item.closed), [items]);

  const filteredShiftReports = useMemo(() => {
    if (reportMachineFilter === "all") return shiftReports;
    return shiftReports.filter((report) => report.machine === reportMachineFilter);
  }, [reportMachineFilter, shiftReports]);

  const filteredClosedItems = useMemo(() => {
    if (reportMachineFilter === "all") return closedItems;
    return closedItems.filter((item) => item.machine === reportMachineFilter);
  }, [closedItems, reportMachineFilter]);

  const selectedShiftReport = filteredShiftReports.find((report) => report.id === selectedShiftReportId) || filteredShiftReports[0] || null;
  const selectedItemReport = filteredClosedItems.find((item) => item.id === selectedItemReportId) || filteredClosedItems[0] || null;

  const reportsForSelectedItem = useMemo(
    () => shiftReports.filter((report) => report.itemId === selectedItemReport?.id),
    [selectedItemReport, shiftReports]
  );

  const currentPalletNumber = activeItem ? Math.min(activeItem.completedPallets + 1, activeItem.palletsTarget) : 1;
  const partialBoxes = activeItem?.partialBoxes || 0;
  const hasPartial = partialBoxes > 0;
  const remainingBoxes = Math.max(boxesPerPallet - partialBoxes, 0);
  const itemFinished = !!activeItem && activeItem.completedPallets >= activeItem.palletsTarget;
  const palletsProgressText = activeItem ? `${activeItem.completedPallets}/${activeItem.palletsTarget}` : "0/0";

  const resetError = () => setErrorMessage("");

  const loginShift = (shiftLabel) => {
    setLoggedInShift(shiftLabel);
    setActiveTab("packing");
    setPartialInput("");
    resetError();
  };

  const saveShiftReport = (item, partialValue) => {
    if (!loggedInShift) return;

    const report = {
      id: makeId(),
      itemId: item.id,
      itemName: item.product,
      lot: item.lot,
      po: item.po,
      machine: item.machine,
      shift: loggedInShift,
      operator: operatorName,
      completedPallets: item.completedPallets,
      partialBoxes: partialValue,
      totalBoxes: item.completedPallets * boxesPerPallet + partialValue,
      createdAt: nowText(),
    };

    setShiftReports((prev) => [report, ...prev]);
    setSelectedShiftReportId(report.id);
  };

  const closeCurrentPallet = () => {
    if (!activeItem) return;
    if (!canCloseFullPallet(activeItem)) {
      setErrorMessage("A raklap csak akkor zárható, ha nincs félkész doboz és a tétel még nincs kész.");
      return;
    }

    resetError();
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const nextCompleted = Math.min(item.completedPallets + 1, item.palletsTarget);
        return {
          ...item,
          completedPallets: nextCompleted,
          partialBoxes: 0,
          closed: nextCompleted >= item.palletsTarget,
          closedAt: nextCompleted >= item.palletsTarget ? nowText() : item.closedAt,
        };
      })
    );
  };

  const finishPartialPallet = () => {
    if (!activeItem) return;
    if (!canFinishPartialPallet(activeItem, partialInput, boxesPerPallet)) {
      setErrorMessage(`A raklap csak akkor zárható, ha pontosan ${boxesPerPallet} doboz jön ki.`);
      return;
    }

    resetError();
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const nextCompleted = Math.min(item.completedPallets + 1, item.palletsTarget);
        return {
          ...item,
          completedPallets: nextCompleted,
          partialBoxes: 0,
          closed: nextCompleted >= item.palletsTarget,
          closedAt: nextCompleted >= item.palletsTarget ? nowText() : item.closedAt,
        };
      })
    );
    setPartialInput("");
  };

  const endShift = () => {
    if (!activeItem || !loggedInShift) return;

    const validationError = validateShiftCloseInput({
      input: partialInput,
      currentPartialBoxes: activeItem.partialBoxes,
      boxesPerPallet,
    });

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const value = parseWholeNumber(partialInput) ?? 0;
    const totalAfter = activeItem.partialBoxes + value;

    resetError();

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;

        if (totalAfter === boxesPerPallet) {
          const nextCompleted = Math.min(item.completedPallets + 1, item.palletsTarget);
          return {
            ...item,
            completedPallets: nextCompleted,
            partialBoxes: 0,
            closed: nextCompleted >= item.palletsTarget,
            closedAt: nextCompleted >= item.palletsTarget ? nowText() : item.closedAt,
          };
        }

        return {
          ...item,
          partialBoxes: totalAfter,
        };
      })
    );

    saveShiftReport(activeItem, value);
    setLoggedInShift("");
    setOperatorName("");
    setPartialInput("");
    setActiveTab("reports");
    setReportView("shift");
  };

  const deleteShiftReport = (reportId) => {
    setShiftReports((prev) => prev.filter((report) => report.id !== reportId));
    if (selectedShiftReportId === reportId) setSelectedShiftReportId("");
  };

  const deleteItemReport = (itemId) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
    setShiftReports((prev) => prev.filter((report) => report.itemId !== itemId));
    if (selectedItemReportId === itemId) setSelectedItemReportId("");
    if (activeItemId === itemId) {
      const nextOpen = items.find((item) => item.id !== itemId && !item.closed);
      setActiveItemId(nextOpen?.id || "");
    }
  };

  const createItem = () => {
    if (!newItem.product.trim() || !newItem.lot.trim() || !newItem.po.trim()) {
      setErrorMessage("Az új tételhez a termék, LOT és PO mező kötelező.");
      return;
    }

    resetError();
    const created = {
      id: makeId(),
      product: newItem.product.trim(),
      lot: newItem.lot.trim(),
      po: newItem.po.trim(),
      machine: newItem.machine,
      palletsTarget: Math.max(Number(newItem.palletsTarget) || 0, 1),
      completedPallets: 0,
      partialBoxes: 0,
      closed: false,
    };

    setItems((prev) => [created, ...prev]);
    setActiveItemId(created.id);
    setNewItem({
      product: "",
      lot: "",
      po: "",
      machine: "DF6 No. 1",
      palletsTarget: 76,
    });
  };

  const updateActiveItem = (field, value) => {
    if (!activeItem) return;

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const updated = { ...item, [field]: value };
        if (updated.completedPallets >= updated.palletsTarget) {
          updated.completedPallets = Math.min(updated.completedPallets, updated.palletsTarget);
          updated.closed = true;
        } else {
          updated.closed = false;
        }
        return updated;
      })
    );
  };

  if (!loggedInShift) {
    return (
      <div style={styles.loginPage}>
        <div style={styles.containerWide}>
          <Panel style={styles.loginPanel}>
            <div style={styles.loginGrid}>
              <div style={styles.cardInset}>
                <div style={styles.brandTitle}>Profilter Technology</div>
                <div style={styles.brandSubtitle}>Raklap és dobozkövető rendszer androidos tablet kijelzőre</div>

                <div style={styles.infoCard}>
                  <div style={styles.infoLabel}>Aktív tétel</div>
                  <div style={styles.infoValue}>{activeItem?.product || "Nincs kiválasztva"}</div>
                  <div style={styles.infoSub}>LOT: {activeItem?.lot || "-"}</div>
                  <div style={styles.infoSub}>PO: {activeItem?.po || "-"}</div>
                  <div style={styles.infoSub}>Gép: {activeItem?.machine || "-"}</div>
                </div>

                <div style={styles.stackMd}>
                  <div>
                    <FieldLabel>Név megadása opcionális</FieldLabel>
                    <TextInput value={operatorName} onChange={(e) => setOperatorName(e.target.value)} placeholder="pl. Zoli" />
                  </div>
                  <div>
                    <FieldLabel>Aktív vagy korábban szüneteltetett tétel</FieldLabel>
                    <SelectInput value={activeItemId} onChange={(e) => setActiveItemId(e.target.value)}>
                      {openItems.map((item) => (
                        <option key={item.id} value={item.id}>{item.product} | {item.lot} | {item.machine}</option>
                      ))}
                    </SelectInput>
                  </div>
                </div>
              </div>

              <div style={styles.shiftPanel}>
                <div style={styles.shiftTitleWrap}><LogIn size={28} /> Műszak belépés</div>
                <div style={styles.stackMd}>
                  {SHIFT_OPTIONS.map((shift) => {
                    const Icon = shift.icon;
                    return (
                      <button key={shift.id} onClick={() => loginShift(shift.label)} style={styles.shiftButton}>
                        <Icon size={32} /> {shift.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.containerWide}>
        {errorMessage && <div style={styles.errorBanner}>Hiba: {errorMessage}</div>}

        <div style={styles.tabBar}>
          {[
            { key: "packing", label: "Csomagoló oldal", icon: Boxes },
            { key: "reports", label: "Riportok", icon: ClipboardList },
            { key: "settings", label: "Beállító oldal", icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{ ...styles.tabButton, ...(active ? styles.tabButtonActive : {}) }}>
                <span style={styles.inlineCenter}><Icon size={16} /> {tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === "packing" && (
          <div style={styles.mainGrid}>
            <Panel style={styles.panelPad}>
              <div style={styles.stackMd}>
                <div style={styles.betweenRow}>
                  <div>
                    <div style={styles.mutedCaps}>Bejelentkezve</div>
                    <div style={styles.titleMd}>{loggedInShift}</div>
                  </div>
                  <span style={styles.badge}>{operatorName || "Név nélkül"}</span>
                </div>

                <div style={styles.infoGrid}>
                  <div style={styles.infoTile}><div style={styles.tileLabel}>Mit gyártunk</div><div style={styles.tileValue}>{activeItem?.product || "-"}</div></div>
                  <div style={styles.infoTile}><div style={styles.tileLabel}>Gép</div><div style={styles.tileValue}>{activeItem?.machine || "-"}</div></div>
                  <div style={styles.infoTile}><div style={styles.tileLabel}>LOT</div><div style={styles.tileValue}>{activeItem?.lot || "-"}</div></div>
                  <div style={styles.infoTile}><div style={styles.tileLabel}>PO</div><div style={styles.tileValue}>{activeItem?.po || "-"}</div></div>
                </div>
              </div>
            </Panel>

            <Panel style={{ ...styles.panelPad, textAlign: "center" }}>
              <div style={styles.stackMd}>
                <div style={styles.palletHero}>
                  <div style={styles.heroLabel}>Aktuális raklap</div>
                  <div style={styles.heroNumber}>{currentPalletNumber}</div>
                  <div style={styles.heroSub}>{palletsProgressText} kész raklap</div>
                  {itemFinished && <div style={styles.successBanner}>A tétel befejeződött.</div>}
                </div>

                {hasPartial ? (
                  <div style={styles.partialBox}>
                    <div style={styles.partialHeader}><AlertTriangle size={24} /> <span>Félkész raklap</span></div>
                    <div style={styles.partialText}>Előző műszak ennyivel hagyta itt:</div>
                    <div style={styles.partialNumber}>{partialBoxes} doboz</div>
                    <div style={styles.partialText}>Neked még kell: <strong>{remainingBoxes} doboz</strong></div>
                    <div>
                      <FieldLabel>Most hány dobozt csináltál?</FieldLabel>
                      <TextInput
                        value={partialInput}
                        onChange={(e) => {
                          setPartialInput(e.target.value);
                          resetError();
                        }}
                        placeholder="0"
                        style={styles.bigNumberInput}
                      />
                    </div>
                    <ActionButton onClick={finishPartialPallet} disabled={!canFinishPartialPallet(activeItem, partialInput, boxesPerPallet)} style={styles.primaryTallButton}>
                      <span style={styles.inlineCenter}><CheckCircle2 size={28} /> {currentPalletNumber}. raklap kész</span>
                    </ActionButton>
                  </div>
                ) : (
                  <div style={styles.fullModeBox}>
                    <div style={styles.fullModeTitle}>Teljes raklapos mód</div>
                    <div style={styles.partialText}>Itt csak akkor kell nyomni, ha egy teljes raklap elkészült.</div>
                    <ActionButton onClick={closeCurrentPallet} disabled={!canCloseFullPallet(activeItem)} style={styles.primaryHugeButton}>
                      <span style={styles.inlineCenter}><PackageCheck size={32} /> {currentPalletNumber}. raklap kész</span>
                    </ActionButton>
                  </div>
                )}
              </div>
            </Panel>

            <Panel style={styles.panelPad}>
              <div style={styles.stackMd}>
                <div style={styles.infoCard}>
                  <div style={styles.sectionTitle}>Műszak lezárás</div>
                  <div style={styles.helpText}>Ha nem egész raklapnál álltok meg, ide írd be, hogy ebben a műszakban hány dobozt csináltatok. Hibás szám vagy túllépés esetén a műszak nem zárható le.</div>
                  <div>
                    <FieldLabel>Doboz ebben a műszakban</FieldLabel>
                    <TextInput
                      value={partialInput}
                      onChange={(e) => {
                        setPartialInput(e.target.value);
                        resetError();
                      }}
                      placeholder="0"
                      style={styles.bigNumberInput}
                    />
                  </div>
                </div>

                <div style={styles.infoCard}><div style={styles.tileLabel}>Mai dátum</div><div style={styles.titleMd}>{todayText()}</div></div>
                <div style={styles.infoCard}><div style={styles.tileLabel}>Állapot</div><div style={styles.titleLg}>{palletsProgressText} raklap</div><div style={styles.helpText}>Folyamatban: {currentPalletNumber}. raklap</div></div>

                <ActionButton onClick={endShift} style={styles.primaryTallButton}>Műszak vége</ActionButton>
              </div>
            </Panel>
          </div>
        )}

        {activeTab === "reports" && (
          <Panel style={styles.panelPad}>
            <div style={styles.stackLg}>
              <div style={styles.reportHeader}>
                <div style={styles.titleLg}>Riportok</div>
                <div style={styles.reportFilters}>
                  <SelectInput value={reportView} onChange={(e) => setReportView(e.target.value)} style={styles.filterInput}>
                    <option value="shift">Műszak riport</option>
                    <option value="item">Tétel riport</option>
                  </SelectInput>
                  <SelectInput value={reportMachineFilter} onChange={(e) => setReportMachineFilter(e.target.value)} style={styles.filterInput}>
                    <option value="all">Minden gép</option>
                    {MACHINE_OPTIONS.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                  </SelectInput>
                </div>
              </div>

              {reportView === "shift" ? (
                <div style={styles.reportGrid}>
                  <div style={styles.stackSm}>
                    {filteredShiftReports.length === 0 ? (
                      <div style={styles.emptyBox}>Még nincs lezárt műszak riport.</div>
                    ) : (
                      filteredShiftReports.map((report) => (
                        <div key={report.id} style={{ ...styles.reportListCard, ...(selectedShiftReport?.id === report.id ? styles.reportListCardActive : {}) }}>
                          <button onClick={() => setSelectedShiftReportId(report.id)} style={styles.reportSelectButton}>
                            <div style={styles.betweenRow}>
                              <div style={styles.reportDate}>{report.createdAt}</div>
                              <span style={styles.reportChip}>{report.shift}</span>
                            </div>
                            <div style={styles.reportTitle}>{report.itemName}</div>
                            <div style={styles.reportSub}>{report.machine}</div>
                            <div style={styles.reportSub}>Összes doboz: {report.totalBoxes}</div>
                            {report.partialBoxes > 0 && <div style={styles.reportWarn}>Félkész átadás: {report.partialBoxes} doboz</div>}
                          </button>
                          <button onClick={() => deleteShiftReport(report.id)} style={styles.deleteButton}><Trash2 size={16} /> Törlés</button>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={styles.detailBox}>
                    {selectedShiftReport ? (
                      <div style={styles.stackMd}>
                        <div style={styles.titleLg}>Műszak riport részletek</div>
                        <div style={styles.detailGrid}>
                          {[
                            ["Dátum / idő", selectedShiftReport.createdAt],
                            ["Műszak", selectedShiftReport.shift],
                            ["Tétel", selectedShiftReport.itemName],
                            ["Gép", selectedShiftReport.machine],
                            ["LOT", selectedShiftReport.lot],
                            ["PO", selectedShiftReport.po],
                            ["Kész raklapok", String(selectedShiftReport.completedPallets)],
                            ["Összes doboz", String(selectedShiftReport.totalBoxes)],
                            ["Félkész doboz", String(selectedShiftReport.partialBoxes)],
                          ].map(([label, value]) => (
                            <div key={label} style={styles.detailTile}>
                              <div style={styles.tileLabel}>{label}</div>
                              <div style={{ ...styles.tileValue, color: label === "Félkész doboz" && selectedShiftReport.partialBoxes > 0 ? "#b91c1c" : "#0f172a" }}>{value}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div style={styles.emptyText}>Nincs kiválasztott műszak riport.</div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={styles.reportGrid}>
                  <div style={styles.stackSm}>
                    {filteredClosedItems.length === 0 ? (
                      <div style={styles.emptyBox}>Még nincs lezárt tétel.</div>
                    ) : (
                      filteredClosedItems.map((item) => (
                        <div key={item.id} style={{ ...styles.reportListCard, ...(selectedItemReport?.id === item.id ? styles.reportListCardActive : {}) }}>
                          <button onClick={() => setSelectedItemReportId(item.id)} style={styles.reportSelectButton}>
                            <div style={styles.reportTitle}>{item.product}</div>
                            <div style={styles.reportSub}>{item.machine}</div>
                            <div style={styles.reportSub}>LOT: {item.lot}</div>
                            <div style={styles.reportSub}>PO: {item.po}</div>
                          </button>
                          <button onClick={() => deleteItemReport(item.id)} style={styles.deleteButton}><Trash2 size={16} /> Törlés</button>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={styles.detailBox}>
                    {selectedItemReport ? (
                      <div style={styles.stackMd}>
                        <div style={styles.titleLg}>Tétel riport részletek</div>
                        <div style={styles.detailGrid}>
                          {[
                            ["Tétel", selectedItemReport.product],
                            ["Gép", selectedItemReport.machine],
                            ["LOT", selectedItemReport.lot],
                            ["PO", selectedItemReport.po],
                            ["Kész raklap", String(selectedItemReport.completedPallets)],
                            ["Lezárva", selectedItemReport.closedAt || "-"],
                          ].map(([label, value]) => (
                            <div key={label} style={styles.detailTile}>
                              <div style={styles.tileLabel}>{label}</div>
                              <div style={styles.tileValue}>{value}</div>
                            </div>
                          ))}
                        </div>

                        <div style={styles.detailTile}>
                          <div style={styles.titleMd}>Ehhez a tételhez tartozó műszakok</div>
                          <div style={styles.stackSm}>
                            {reportsForSelectedItem.length === 0 ? (
                              <div style={styles.emptyText}>Ehhez a tételhez még nincs műszak riport.</div>
                            ) : (
                              reportsForSelectedItem.map((report) => (
                                <div key={report.id} style={styles.subReportCard}>
                                  <div style={styles.betweenRow}>
                                    <div style={styles.titleSm}>{report.shift}</div>
                                    <div style={styles.reportDate}>{report.createdAt}</div>
                                  </div>
                                  <div style={styles.reportSub}>Kész raklap: {report.completedPallets}</div>
                                  <div style={styles.reportSub}>Összes doboz: {report.totalBoxes}</div>
                                  <div style={{ ...styles.reportSub, color: report.partialBoxes > 0 ? "#b91c1c" : "#475569", fontWeight: 700 }}>Félkész doboz: {report.partialBoxes}</div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={styles.emptyText}>Nincs kiválasztott tétel riport.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Panel>
        )}

        {activeTab === "settings" && (
          <div style={styles.settingsGrid}>
            <Panel style={styles.panelPadLg}>
              <div style={styles.stackMd}>
                <div style={styles.headerWithIcon}><Factory size={20} /> Új tétel létrehozása</div>
                <div><FieldLabel>Mit gyártunk</FieldLabel><TextInput value={newItem.product} onChange={(e) => setNewItem({ ...newItem, product: e.target.value })} /></div>
                <div><FieldLabel>LOT szám</FieldLabel><TextInput value={newItem.lot} onChange={(e) => setNewItem({ ...newItem, lot: e.target.value })} /></div>
                <div><FieldLabel>PO szám</FieldLabel><TextInput value={newItem.po} onChange={(e) => setNewItem({ ...newItem, po: e.target.value })} /></div>
                <div>
                  <FieldLabel>Melyik gépen</FieldLabel>
                  <SelectInput value={newItem.machine} onChange={(e) => setNewItem({ ...newItem, machine: e.target.value })}>
                    {MACHINE_OPTIONS.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                  </SelectInput>
                </div>
                <div><FieldLabel>Raklap / rendelés</FieldLabel><TextInput type="number" value={newItem.palletsTarget} onChange={(e) => setNewItem({ ...newItem, palletsTarget: Number(e.target.value) || 0 })} /></div>
                <div><FieldLabel>Doboz / raklap</FieldLabel><TextInput type="number" value={boxesPerPallet} onChange={(e) => setBoxesPerPallet(Math.max(Number(e.target.value) || 1, 1))} /></div>
                <ActionButton onClick={createItem} style={styles.fullWidthButton}>Tétel mentése</ActionButton>
              </div>
            </Panel>

            <Panel style={styles.panelPadLg}>
              <div style={styles.stackMd}>
                <div style={styles.headerWithIcon}><Pencil size={20} /> Futó tétel módosítása</div>
                <div>
                  <FieldLabel>Aktív tétel kiválasztása</FieldLabel>
                  <SelectInput value={activeItemId} onChange={(e) => setActiveItemId(e.target.value)}>
                    {items.map((item) => <option key={item.id} value={item.id}>{item.product} | {item.lot} | {item.machine}</option>)}
                  </SelectInput>
                </div>

                {activeItem && (
                  <div style={styles.infoCard}>
                    <div style={styles.stackMd}>
                      <div><FieldLabel>Mit gyártunk</FieldLabel><TextInput value={activeItem.product} onChange={(e) => updateActiveItem("product", e.target.value)} /></div>
                      <div><FieldLabel>LOT szám</FieldLabel><TextInput value={activeItem.lot} onChange={(e) => updateActiveItem("lot", e.target.value)} /></div>
                      <div><FieldLabel>PO szám</FieldLabel><TextInput value={activeItem.po} onChange={(e) => updateActiveItem("po", e.target.value)} /></div>
                      <div>
                        <FieldLabel>Melyik gépen</FieldLabel>
                        <SelectInput value={activeItem.machine} onChange={(e) => updateActiveItem("machine", e.target.value)}>
                          {MACHINE_OPTIONS.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                        </SelectInput>
                      </div>
                      <div><FieldLabel>Raklap / rendelés</FieldLabel><TextInput type="number" value={activeItem.palletsTarget} onChange={(e) => updateActiveItem("palletsTarget", Number(e.target.value) || 0)} /></div>
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#f1f5f9", padding: 12 },
  loginPage: { minHeight: "100vh", background: "#f1f5f9", padding: 16 },
  containerWide: { maxWidth: 1280, margin: "0 auto" },
  panel: { borderRadius: 24, border: "1px solid #e2e8f0", background: "#ffffff", boxShadow: "0 1px 2px rgba(15,23,42,0.06)" },
  panelPad: { padding: 16 },
  panelPadLg: { padding: 24 },
  loginPanel: { padding: 24 },
  loginGrid: { display: "grid", gap: 16, gridTemplateColumns: "1.1fr 1fr" },
  cardInset: { borderRadius: 24, background: "#ffffff", padding: 20, boxShadow: "inset 0 0 0 1px #e2e8f0" },
  brandTitle: { fontSize: 32, fontWeight: 900, letterSpacing: -0.5, color: "#0f172a" },
  brandSubtitle: { marginTop: 4, fontSize: 14, color: "#64748b" },
  infoCard: { marginTop: 20, borderRadius: 18, background: "#f8fafc", padding: 16 },
  infoLabel: { fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#64748b" },
  infoValue: { marginTop: 8, fontSize: 24, fontWeight: 900, color: "#0f172a" },
  infoSub: { marginTop: 6, fontSize: 14, color: "#475569" },
  stackMd: { display: "grid", gap: 12, marginTop: 20 },
  stackLg: { display: "grid", gap: 16 },
  stackSm: { display: "grid", gap: 8 },
  shiftPanel: { borderRadius: 24, background: "#0f172a", padding: 20, color: "white" },
  shiftTitleWrap: { marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 30, fontWeight: 900 },
  shiftButton: { display: "flex", height: 80, alignItems: "center", gap: 16, borderRadius: 24, background: "rgba(255,255,255,0.10)", color: "white", padding: "0 20px", fontSize: 28, fontWeight: 900, border: "none", cursor: "pointer" },
  fieldLabel: { fontSize: 14, fontWeight: 700, color: "#334155" },
  input: { marginTop: 8, height: 48, width: "100%", borderRadius: 16, border: "1px solid #cbd5e1", background: "#fff", padding: "0 16px", fontSize: 16, outline: "none" },
  button: { border: "none", cursor: "pointer", transition: "all 0.15s ease" },
  buttonDark: { background: "#0f172a", color: "white" },
  buttonDanger: { background: "#dc2626", color: "white" },
  buttonDisabled: { background: "#cbd5e1", color: "white", cursor: "not-allowed" },
  errorBanner: { marginBottom: 12, borderRadius: 16, border: "1px solid #fecaca", background: "#fef2f2", padding: "12px 16px", fontSize: 16, fontWeight: 700, color: "#b91c1c" },
  tabBar: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, borderRadius: 16, background: "#fff", padding: 8, boxShadow: "0 1px 2px rgba(15,23,42,0.06)", marginBottom: 12 },
  tabButton: { border: "none", background: "transparent", borderRadius: 12, padding: "12px 8px", fontSize: 16, fontWeight: 700, color: "#334155", cursor: "pointer" },
  tabButtonActive: { background: "#0f172a", color: "white" },
  inlineCenter: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 },
  mainGrid: { display: "grid", gap: 12, gridTemplateColumns: "1fr 1.1fr 0.95fr" },
  betweenRow: { display: "flex", alignItems: "center", justifyContent: "space-between" },
  mutedCaps: { fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#64748b" },
  titleMd: { fontSize: 22, fontWeight: 900, color: "#0f172a" },
  titleLg: { fontSize: 28, fontWeight: 900, color: "#0f172a" },
  titleSm: { fontSize: 18, fontWeight: 900, color: "#0f172a" },
  badge: { borderRadius: 12, background: "#f1f5f9", padding: "8px 12px", fontSize: 14, fontWeight: 700, color: "#334155" },
  infoGrid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 },
  infoTile: { borderRadius: 16, background: "#f8fafc", padding: 12 },
  tileLabel: { fontSize: 12, color: "#64748b" },
  tileValue: { fontSize: 18, fontWeight: 900, color: "#0f172a" },
  palletHero: { borderRadius: 24, background: "#0f172a", padding: 24, color: "white" },
  heroLabel: { fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#cbd5e1" },
  heroNumber: { marginTop: 8, fontSize: 84, lineHeight: 1, fontWeight: 900 },
  heroSub: { marginTop: 12, fontSize: 24, fontWeight: 700 },
  successBanner: { marginTop: 12, borderRadius: 16, background: "rgba(16,185,129,0.2)", padding: 12, fontSize: 18, fontWeight: 900, color: "#d1fae5" },
  partialBox: { borderRadius: 24, border: "1px solid #fde68a", background: "#fffbeb", padding: 20 },
  partialHeader: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#92400e", fontSize: 30, fontWeight: 900 },
  partialText: { marginTop: 12, fontSize: 20, color: "#334155" },
  partialNumber: { marginTop: 4, fontSize: 52, fontWeight: 900, color: "#0f172a" },
  bigNumberInput: { height: 80, borderRadius: 24, textAlign: "center", fontSize: 42, fontWeight: 900 },
  primaryTallButton: { height: 96, width: "100%", borderRadius: 24, fontSize: 30, fontWeight: 900, marginTop: 16 },
  primaryHugeButton: { height: 112, width: "100%", borderRadius: 24, fontSize: 38, fontWeight: 900, marginTop: 20 },
  fullModeBox: { borderRadius: 24, border: "1px solid #bbf7d0", background: "#ecfdf5", padding: 20 },
  fullModeTitle: { fontSize: 30, fontWeight: 900, color: "#047857" },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: "#475569" },
  helpText: { marginTop: 8, fontSize: 14, color: "#64748b", lineHeight: 1.45 },
  reportHeader: { display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  reportFilters: { display: "flex", gap: 12, flexWrap: "wrap" },
  filterInput: { width: 224 },
  reportGrid: { display: "grid", gap: 16, gridTemplateColumns: "0.95fr 1.05fr" },
  emptyBox: { borderRadius: 16, background: "#f8fafc", padding: 16, color: "#64748b" },
  reportListCard: { borderRadius: 16, border: "1px solid #e2e8f0", background: "white", padding: 16 },
  reportListCardActive: { borderColor: "#0f172a", background: "#f8fafc" },
  reportSelectButton: { width: "100%", background: "transparent", border: "none", textAlign: "left", padding: 0, cursor: "pointer" },
  reportDate: { fontSize: 12, fontWeight: 700, color: "#64748b" },
  reportChip: { borderRadius: 12, border: "1px solid #cbd5e1", padding: "4px 8px", fontSize: 12, fontWeight: 700, color: "#334155" },
  reportTitle: { marginTop: 8, fontSize: 18, fontWeight: 900, color: "#0f172a" },
  reportSub: { marginTop: 4, fontSize: 14, color: "#475569" },
  reportWarn: { marginTop: 8, fontSize: 14, fontWeight: 700, color: "#b91c1c" },
  deleteButton: { marginTop: 12, display: "inline-flex", alignItems: "center", gap: 8, borderRadius: 12, background: "#fef2f2", border: "none", padding: "8px 12px", fontSize: 14, fontWeight: 700, color: "#b91c1c", cursor: "pointer" },
  detailBox: { borderRadius: 24, background: "#f8fafc", padding: 20 },
  detailGrid: { display: "grid", gap: 12, gridTemplateColumns: "repeat(2, 1fr)" },
  detailTile: { borderRadius: 16, background: "white", padding: 16 },
  emptyText: { color: "#64748b" },
  subReportCard: { borderRadius: 16, border: "1px solid #e2e8f0", padding: 12 },
  settingsGrid: { display: "grid", gap: 12, gridTemplateColumns: "0.95fr 1.05fr" },
  headerWithIcon: { display: "flex", alignItems: "center", gap: 8, fontSize: 24, fontWeight: 900, color: "#0f172a" },
  fullWidthButton: { width: "100%", height: 56, borderRadius: 16, fontSize: 18, fontWeight: 900 },
};
