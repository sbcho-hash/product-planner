const STORAGE_KEY = "sb-product-planner-data-v2";
const LEGACY_KEYS = [];
const APP_VERSION = "3.0.0";
const DEFAULT_BRAND_NAME = "SB";

const DEFAULT_DOCS = ["COA", "시험성적서", "수입신고필증", "원산지 확인서", "GMO 확인서", "원료 규격서", "MSDS", "성분등록증", "최종 견적서", "최종 디자인 파일"];
const HIGH_RISK = ["처방", "치료", "질병", "췌장염", "고지혈", "완화", "개선", "예방", "의약", "진단", "혈당", "당뇨"];
const MID_RISK = ["저지방", "low fat", "저당", "다이어트", "기능성", "down", "감소", "면역", "관절", "피부", "장건강", "구강", "혈행"];
const LOW_RISK = ["함유", "기호", "데일리", "가벼운", "원료", "편의", "균형", "영양"];
const CHECK_STATUS = ["요청 전", "진행중", "진행 완료", "확인 필요", "보류"];
const QA_STATUS = ["요청 전", "회신 대기", "추가 확인", "내부 검토", "완료"];
const STAGES = ["기획", "샘플 검토", "품평", "표시사항 검토", "원가 검토", "출시 준비", "출시 완료"];
const SPEC_TEMPLATE_ITEMS = ["내용물_OEM", "내용물_향(1)", "내용물_원료(1)", "내용물_원료(2)", "내용물_원료(3)", "내용물_원료(4)", "내용물_원료(5)", "내용물_원료(6)", "내용물_원료(7)", "내용물_원료(8)"];
const PACK_TEMPLATE_ITEMS = ["IN BOX", "OUT BOX", "IN POUCH", "OUT POUCH", "캡", "용기", "스티커(전면)", "스티커(후면)", "스티커(측면)", "스티커(포인트)", "기타_(1)", "기타_(2)"];

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
let state = loadState();
let selectedId = state.selectedId || state.products[0]?.id;
let deferredPrompt = null;
let saveTimer = null;

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
}

function esc(value) {
  return String(value ?? "").replace(/[&<>\"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
}
function attr(value) { return esc(value).replace(/'/g, "&#39;"); }
function nl(value) { return esc(value).replace(/\n/g, "<br>"); }
function num(value) { return Number(value) || 0; }
function money(value) { return Number.isFinite(Number(value)) ? `${Math.round(Number(value)).toLocaleString("ko-KR")}원` : "-"; }
function pct(value) { return Number.isFinite(Number(value)) ? `${Number(value).toFixed(1)}%` : "-"; }
function decimal(value, digits = 2) { return Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : "-"; }
function today() { return new Date().toISOString().slice(0, 10); }
function currentProduct() { return state.products.find(p => p.id === selectedId) || state.products[0]; }
function currentBrand(p = currentProduct()) { return p?.brand || DEFAULT_BRAND_NAME; }

function baseProduct(overrides = {}) {
  const product = {
    id: uid(),
    name: "신규 제품",
    brand: DEFAULT_BRAND_NAME,
    maker: "",
    form: "",
    category: "사료",
    capacity: "",
    unitWeightG: 0,
    stage: "기획",
    owner: "",
    launchDate: "",
    channel: "동물병원 / 온라인",
    conceptTitle: "",
    conceptStatement: "",
    targetCustomer: "",
    productPromise: "",
    fullIngredients: "",
    nutritionTargets: "",
    planningNotes: "",
    decisionMemo: "",
    premixBatchG: 1000,
    docs: DEFAULT_DOCS.map(name => ({ id: uid(), name, checked: false, memo: "" })),
    keyPoints: [
      { id: uid(), title: "제품 컨셉", detail: "" },
      { id: uid(), title: "핵심 원료/기능", detail: "" },
      { id: uid(), title: "표시·규제 검토", detail: "" }
    ],
    checklist: defaultChecklist(),
    ingredients: [],
    premix: [],
    specRows: [],
    packRows: [],
    costRows: [
      { id: uid(), name: "OEM/제조원가", amount: 0, memo: "" },
      { id: uid(), name: "자사 제공 원료", amount: 0, memo: "" },
      { id: uid(), name: "내피/포장비", amount: 0, memo: "" },
      { id: uid(), name: "외피/단상자", amount: 0, memo: "" },
      { id: uid(), name: "물류·기타", amount: 0, memo: "" }
    ],
    pricePolicies: [
      { id: uid(), name: "일반정책", supplyPrice: 0, policy: "3 + 1", paidQty: 3, totalQty: 4, retailPrice: 0 },
      { id: uid(), name: "행사정책", supplyPrice: 0, policy: "1 + 1", paidQty: 1, totalQty: 2, retailPrice: 0 }
    ],
    salesPlan: [
      { id: uid(), month: "04월", item: "본품", unit: "ea", qty: 0, memo: "런칭 예정" },
      { id: uid(), month: "05월", item: "본품", unit: "ea", qty: 0, memo: "판매 모니터링" },
      { id: uid(), month: "06월", item: "본품", unit: "ea", qty: 0, memo: "재고 이월 반영" }
    ],
    claims: [],
    qa: [],
    ...overrides
  };
  product.brand = product.brand || DEFAULT_BRAND_NAME;
  return product;
}

function defaultChecklist() {
  const rows = [
    ["신제품 개발 단계", "시장 조사", "시장/경쟁 제품 조사"],
    ["신제품 개발 단계", "제조사", "제조 가능 확인"],
    ["신제품 개발 단계", "제조사", "제조사 미팅"],
    ["신제품 개발 단계", "기획안 작성", "컨셉 설정"],
    ["신제품 개발 단계", "기획안 작성", "기능성 원료 검토"],
    ["신제품 개발 단계", "기획안 작성", "기획안 컨펌"],
    ["신제품 개발 단계", "샘플 제작", "1차 샘플 제작"],
    ["신제품 개발 단계", "샘플 품평", "자사 내 품평"],
    ["신제품 개발 단계", "샘플 품평", "동물병원/외부 품평"],
    ["신제품 개발 단계", "견적 수령 및 검토", "견적서 수령 및 검토"],
    ["신제품 개발 단계", "사료 성분 검사", "7대 성분/기능성 원료 검사"],
    ["신제품 개발 단계", "사료 성분 등록", "성분등록 진행"],
    ["패키지 디자인 단계", "외피", "형태/재질/견적/디자인 시안"],
    ["패키지 디자인 단계", "내피", "형태/재질/견적/디자인 시안"],
    ["패키지 디자인 단계", "인박스", "형태/재질/견적/디자인 시안"],
    ["패키지 디자인 단계", "아웃박스", "형태/재질/견적/디자인 시안"],
    ["패키지 디자인 단계", "샘플 파우치", "샘플 파우치 제작/검수"],
    ["패키지 디자인 단계", "문안 검토", "자사/제조사/유관부서 문안 검토"],
    ["출시 준비 단계", "제품 설명서 작성", "제품 설명서 및 상세페이지 자료 정리"],
    ["출시 준비 단계", "가격구조 설정", "가격구조안 작성"],
    ["출시 준비 단계", "월 예상 판매계획서 작성", "월별 예상 판매량 산정"],
    ["출시 준비 단계", "완제품 사양서 작성", "완제품 사양서 작성"],
    ["출시 준비 단계", "자사 제공원료 자료", "원료 자료 및 프리믹스 작성"],
    ["출시 준비 단계", "사료 성분 등록증", "성분등록증 확보"],
    ["출시 준비 단계", "최종 견적서", "최종 견적서 확보"],
    ["출시 준비 단계", "최종 디자인 파일", "최종 인쇄/디자인 파일 확보"]
  ];
  return rows.map(([category, workflow, detail]) => ({ id: uid(), category, workflow, detail, status: "요청 전", owner: "", due: "", memo: "" }));
}

function sampleProduct() {
  return baseProduct({
    name: "SB 저지방 습식 사료",
    maker: "제조사 확인 중",
    form: "습식 파우치",
    category: "배합사료",
    capacity: "100g / 파우치",
    unitWeightG: 100,
    stage: "기획",
    owner: "사업기획부",
    launchDate: today(),
    conceptTitle: "지방 부담을 낮춘 데일리 습식 사료",
    conceptStatement: "지방 관리가 필요한 반려견도 부담 없이 급여할 수 있도록 저지방 설계와 고소화 원료를 중심으로 구성한 습식 사료",
    targetCustomer: "지방 함량을 고려해 식단을 관리하는 반려견 보호자",
    productPromise: "저지방 설계, 고소화 원료, 주식 급여 가능성을 동시에 검토",
    fullIngredients: "가수분해닭고기, 쌀가루, 포스트바이오틱스, L-글루타민, 미량광물질류 및 비타민합제, 토코페롤",
    nutritionTargets: "DM 기준 조단백 20~22%, 조지방 5~7%, 조섬유 2% 이하, 칼슘:인 1:1~2:1",
    planningNotes: "정량 수치 표현은 시험성적서와 제조 편차 확인 후 보조 영역 중심으로 검토. 질병/치료 오인 가능성이 있는 표현은 제외.",
    decisionMemo: "현재는 기획안·성분 목표·원가 구조를 병행 검토하는 단계. 제조사 회신과 시험성적서 확보 후 표시 문구 확정 필요.",
    docs: DEFAULT_DOCS.map((name, i) => ({ id: uid(), name, checked: i < 2, memo: "" })),
    keyPoints: [
      { id: uid(), title: "AAFCO 주식 영양 설계", detail: "DM 기준 주요 영양성분 범위를 설정하고, 비타민/미량광물질 합제로 균형 설계 검토" },
      { id: uid(), title: "고소화 단백질원", detail: "가수분해 닭고기 등 소화 부담을 낮출 수 있는 단백질원 중심 설계" },
      { id: uid(), title: "표시 문구 방향", detail: "질병명·치료·개선 표현은 배제하고, 원료와 영양 설계 중심으로 표현" }
    ],
    checklist: defaultChecklist().map((row, i) => ({ ...row, status: i < 4 ? "진행중" : "요청 전" })),
    ingredients: [
      { id: uid(), name: "조지방", inputMg: 6000, purity: 100, targetMg: 6000, unit: "mg/100g", source: "시험성적서 필요", status: "확인 필요", memo: "제품 기준 지방 함량 목표 검토" },
      { id: uid(), name: "L-글루타민", inputMg: 100, purity: 98, targetMg: 80, unit: "mg/개", source: "원료 규격서", status: "검토 중", memo: "열처리 손실 가능성 확인" }
    ],
    premixBatchG: 1000,
    premix: [
      { id: uid(), name: "L-글루타민", grams: 1, priceKg: 60000, memo: "건기식 원료 공급 가능 여부 확인" },
      { id: uid(), name: "포스트바이오틱스", grams: 0.5, priceKg: 120000, memo: "사균체 원료 규격 확인" }
    ],
    specRows: [
      { id: uid(), item: "내용물_OEM", maker: "제조사 확인 중", erp: "", spec: "습식 파우치 내용물", contentPct: 100, qtyG: 100, leadTime: "약 30일", moq: "협의", warehouse: "제조사", unitPriceKg: 0, memo: "" }
    ],
    packRows: [
      { id: uid(), item: "IN POUCH", maker: "부자재 업체", spec: "스탠드 파우치", moq: "30,000pcs", warehouse: "제조사", unitCostEa: 0, memo: "재질/규격 확인" },
      { id: uid(), item: "OUT BOX", maker: "인쇄 업체", spec: "아웃박스", moq: "협의", warehouse: "제조사", unitCostEa: 0, memo: "목형/동판비 별도 확인" }
    ],
    costRows: [
      { id: uid(), name: "OEM/제조원가", amount: 1200, memo: "내용물 기준" },
      { id: uid(), name: "자사 제공 원료", amount: 150, memo: "기능성 원료" },
      { id: uid(), name: "내피/포장비", amount: 260, memo: "파우치" },
      { id: uid(), name: "물류·기타", amount: 90, memo: "임시 입력" }
    ],
    pricePolicies: [
      { id: uid(), name: "일반정책", supplyPrice: 1900, policy: "3 + 1", paidQty: 3, totalQty: 4, retailPrice: 2900 },
      { id: uid(), name: "행사정책", supplyPrice: 1900, policy: "1 + 1", paidQty: 1, totalQty: 2, retailPrice: 2900 }
    ],
    salesPlan: [
      { id: uid(), month: "04월", item: "본품[100g/ea]", unit: "ea", qty: 4000, memo: "런칭 예정" },
      { id: uid(), month: "05월", item: "본품[100g/ea]", unit: "ea", qty: 3500, memo: "초기 판매 모니터링" },
      { id: uid(), month: "06월", item: "본품[100g/ea]", unit: "ea", qty: 3500, memo: "과재고 시 이월" }
    ],
    claims: [
      { id: uid(), location: "전면", text: "가볍게 급여하기 좋은 저지방 타입", memo: "질병/치료 표현 배제" },
      { id: uid(), location: "상세페이지", text: "고소화 원료와 균형 영양 설계", memo: "근거 자료 확보 필요" }
    ],
    qa: [
      { id: uid(), company: "제조사", request: "저지방 표현 사용 가능 여부와 근거 자료 확인", due: "", status: "회신 대기", response: "" }
    ]
  });
}

function migrateProduct(raw) {
  const p = baseProduct({ ...raw });
  p.id = raw.id || uid();
  p.name = raw.name || "신규 제품";
  p.brand = raw.brand || p.brand || DEFAULT_BRAND_NAME;
  p.unitWeightG = num(raw.unitWeightG || raw.weightG);
  p.capacity = raw.capacity || (raw.weightG ? `${raw.weightG}g` : "");
  p.docs = Array.isArray(raw.docs) && raw.docs.length ? raw.docs.map(d => ({ id: d.id || uid(), name: d.name || "서류", checked: !!d.checked, memo: d.memo || "" })) : p.docs;
  p.keyPoints = Array.isArray(raw.keyPoints) && raw.keyPoints.length ? raw.keyPoints.map(k => ({ id: k.id || uid(), title: k.title || "", detail: k.detail || "" })) : p.keyPoints;
  p.checklist = Array.isArray(raw.checklist) && raw.checklist.length ? raw.checklist.map(c => ({ id: c.id || uid(), category: c.category || "", workflow: c.workflow || "", detail: c.detail || "", status: c.status || "요청 전", owner: c.owner || "", due: c.due || "", memo: c.memo || "" })) : p.checklist;
  p.ingredients = Array.isArray(raw.ingredients) ? raw.ingredients.map(i => ({ id: i.id || uid(), name: i.name || "", inputMg: num(i.inputMg), purity: num(i.purity || 100), targetMg: num(i.targetMg), unit: i.unit || "mg/개", source: i.source || "", status: i.status || "확인 필요", memo: i.memo || "" })) : [];
  p.premix = Array.isArray(raw.premix) ? raw.premix.map(i => ({ id: i.id || uid(), name: i.name || "", grams: num(i.grams), priceKg: num(i.priceKg), memo: i.memo || "" })) : [];
  p.specRows = Array.isArray(raw.specRows) ? raw.specRows.map(r => ({ id: r.id || uid(), item: r.item || "", maker: r.maker || "", erp: r.erp || "", spec: r.spec || "", contentPct: num(r.contentPct), qtyG: num(r.qtyG), leadTime: r.leadTime || "", moq: r.moq || "", warehouse: r.warehouse || "", unitPriceKg: num(r.unitPriceKg), memo: r.memo || "" })) : [];
  p.packRows = Array.isArray(raw.packRows) ? raw.packRows.map(r => ({ id: r.id || uid(), item: r.item || "", maker: r.maker || "", spec: r.spec || "", moq: r.moq || "", warehouse: r.warehouse || "", unitCostEa: num(r.unitCostEa), memo: r.memo || "" })) : [];
  if (raw.costs && !raw.costRows) {
    p.costRows = [
      { id: uid(), name: "제품 원가", amount: num(raw.costs.unitCost), memo: "" },
      { id: uid(), name: "포장비", amount: num(raw.costs.packCost), memo: "" },
      { id: uid(), name: "물류·기타비", amount: num(raw.costs.logisticsCost), memo: "" }
    ];
    p.pricePolicies = [{ id: uid(), name: "일반정책", supplyPrice: num(raw.costs.retailPrice) * num(raw.costs.supplyRate) / 100, policy: "일반", paidQty: 1, totalQty: 1, retailPrice: num(raw.costs.retailPrice) }];
  }
  p.costRows = Array.isArray(raw.costRows) && raw.costRows.length ? raw.costRows.map(r => ({ id: r.id || uid(), name: r.name || "", amount: num(r.amount), memo: r.memo || "" })) : p.costRows;
  p.pricePolicies = Array.isArray(raw.pricePolicies) && raw.pricePolicies.length ? raw.pricePolicies.map(r => ({ id: r.id || uid(), name: r.name || "", supplyPrice: num(r.supplyPrice), policy: r.policy || "", paidQty: num(r.paidQty || 1), totalQty: num(r.totalQty || 1), retailPrice: num(r.retailPrice) })) : p.pricePolicies;
  p.salesPlan = Array.isArray(raw.salesPlan) && raw.salesPlan.length ? raw.salesPlan.map(r => ({ id: r.id || uid(), month: r.month || "", item: r.item || "", unit: r.unit || "ea", qty: num(r.qty), memo: r.memo || "" })) : p.salesPlan;
  p.claims = Array.isArray(raw.claims) ? raw.claims.map(c => ({ id: c.id || uid(), location: c.location || "전면", text: c.text || "", memo: c.memo || "" })) : [];
  p.qa = Array.isArray(raw.qa) ? raw.qa.map(q => ({ id: q.id || uid(), company: q.company || "", request: q.request || "", due: q.due || "", status: q.status || "요청 전", response: q.response || "" })) : [];
  return p;
}

function loadState() {
  const candidates = [localStorage.getItem(STORAGE_KEY), ...LEGACY_KEYS.map(k => localStorage.getItem(k))].filter(Boolean);
  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.products) && parsed.products.length) {
        const migrated = { version: APP_VERSION, selectedId: parsed.selectedId, products: parsed.products.map(migrateProduct) };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    } catch (e) { console.warn(e); }
  }
  const product = sampleProduct();
  return { version: APP_VERSION, selectedId: product.id, products: [product] };
}

function saveState() {
  state.version = APP_VERSION;
  state.selectedId = selectedId;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const el = $("#saveState");
  if (el) {
    el.textContent = "저장됨";
    el.style.color = "var(--good)";
  }
}
function scheduleSave() {
  const el = $("#saveState");
  if (el) {
    el.textContent = "저장 중...";
    el.style.color = "var(--warn)";
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 250);
}
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 1800);
}

function renderAll() {
  renderProducts();
  renderOverview();
  renderPlan();
  renderChecklist();
  renderFormulation();
  renderSpecification();
  renderPriceSales();
  renderLabelQa();
  renderReportExport();
}

function renderProducts() {
  const query = ($("#productSearch")?.value || "").trim().toLowerCase();
  const list = $("#productList");
  list.innerHTML = "";
  state.products
    .filter(p => !query || `${p.name} ${p.maker} ${p.stage}`.toLowerCase().includes(query))
    .forEach(p => {
      const li = document.createElement("li");
      li.className = `product-item ${p.id === selectedId ? "active" : ""}`;
      li.dataset.productId = p.id;
      li.innerHTML = `<strong>${esc(p.name || "제품명 미입력")}</strong><span>${esc(p.stage || "-")} · ${esc(p.maker || "제조사 미입력")}</span>`;
      list.appendChild(li);
    });
}

function productSummary(p) {
  const missingDocs = p.docs.filter(d => !d.checked).length;
  const openChecklist = p.checklist.filter(c => c.status !== "진행 완료").length;
  const openQa = p.qa.filter(q => q.status !== "완료").length;
  const riskyClaims = p.claims.filter(c => analyzeClaim(c.text).level !== "good").length;
  const margin = pricePolicyResults(p)[0]?.margin;
  return { missingDocs, openChecklist, openQa, riskyClaims, margin };
}

function renderOverview() {
  const p = currentProduct();
  const s = productSummary(p);
  const risks = buildRiskItems(p).slice(0, 7);
  const actions = buildNextActions(p).slice(0, 7);
  $("#overview").innerHTML = `
    <div class="grid two">
      <article class="card">
        <div class="card-head"><h2>제품 기본정보</h2><span id="saveState" class="save-state">저장됨</span></div>
        <div class="form-grid">
          ${field("제품명", "name", p.name)}
          ${field("브랜드명", "brand", currentBrand(p))}
          ${field("제조사", "maker", p.maker)}
          ${field("제형", "form", p.form, "text", "예: 파우치 / 캔 / 츄어블 / 분말")}
          ${field("제품분류", "category", p.category)}
          ${field("용량/규격", "capacity", p.capacity, "text", "예: 100g / 파우치")}
          ${field("1개 중량(g)", "unitWeightG", p.unitWeightG, "number")}
          <label>출시/검토 단계<select data-bind="stage">${options(STAGES, p.stage)}</select></label>
          ${field("담당/부서", "owner", p.owner)}
          ${field("예상 출시일", "launchDate", p.launchDate, "date")}
        </div>
      </article>
      <article class="card">
        <div class="card-head">
          <h2>현재 검토 상태</h2>
          <button class="btn danger ghost" data-action="deleteProduct">제품 삭제</button>
        </div>
        <div class="status-grid">
          <div class="stat"><strong>${s.openChecklist}</strong><span>미완료 체크리스트</span></div>
          <div class="stat"><strong>${s.missingDocs}</strong><span>미확보 서류</span></div>
          <div class="stat"><strong>${s.riskyClaims}</strong><span>주의 표시문구</span></div>
          <div class="stat"><strong>${s.margin == null ? "-" : pct(s.margin)}</strong><span>첫 정책 마진율</span></div>
        </div>
        <label style="margin-top:.9rem">최종 의사결정/대표 보고 메모<textarea data-bind="decisionMemo" rows="6" placeholder="결론, 대표님 코멘트, 내부 검토 메모를 입력하세요.">${esc(p.decisionMemo)}</textarea></label>
      </article>
    </div>
    <div class="grid three">
      <article class="card"><h3>필수 서류 체크</h3><div class="risk-list">${p.docs.map(d => `
        <label class="risk-item" style="display:flex; gap:.55rem; align-items:center; font-weight:700">
          <input style="width:auto" type="checkbox" data-collection="docs" data-id="${d.id}" data-field="checked" ${d.checked ? "checked" : ""} />
          <span>${esc(d.name)}</span>
        </label>`).join("")}</div></article>
      <article class="card"><h3>자동 리스크 메모</h3><div class="risk-list">${risks.map(r => `<div class="risk-item">${esc(r)}</div>`).join("") || `<div class="risk-item">현재 자동 체크 기준에서 큰 리스크는 없습니다.</div>`}</div></article>
      <article class="card"><h3>다음 액션</h3><div class="risk-list">${actions.map(a => `<div class="risk-item">${esc(a)}</div>`).join("")}</div></article>
    </div>
  `;
}

function renderPlan() {
  const p = currentProduct();
  $("#plan").innerHTML = `
    <article class="card">
      <div class="card-head">
        <div><h2>기획안 기본 양식</h2><p class="hint">기본 정보와 원료/검토 내용을 바탕으로 기획안 초안을 자동 작성하고, 다운로드 시 업로드하신 원본 엑셀 양식의 셀만 채워 내보냅니다.</p></div>
        <div class="header-actions"><button class="btn subtle" data-action="autoWritePlan">기획안 자동 작성</button><button class="btn primary" data-export="planning">원본양식 XLSX</button></div>
      </div>
      <div class="form-grid">
        ${field("제품명", "name", p.name)}
        ${field("제조사", "maker", p.maker)}
        ${field("브랜드명", "brand", currentBrand(p))}
        ${field("용량", "capacity", p.capacity)}
      </div>
      <div class="form-grid" style="margin-top:.75rem">
        <label>제품 컨셉 제목<textarea data-bind="conceptTitle" rows="3" placeholder="예: 지방 부담을 낮춘 데일리 습식 사료">${esc(p.conceptTitle)}</textarea></label>
        <label>타깃/급여 대상<textarea data-bind="targetCustomer" rows="3" placeholder="예: 지방 함량을 고려해 식단을 관리하는 반려견 보호자">${esc(p.targetCustomer)}</textarea></label>
      </div>
      <label style="margin-top:.75rem">제품 컨셉 설명<textarea data-bind="conceptStatement" rows="5">${esc(p.conceptStatement)}</textarea></label>
      <label style="margin-top:.75rem">전성분<textarea data-bind="fullIngredients" rows="4">${esc(p.fullIngredients)}</textarea></label>
      <label style="margin-top:.75rem">영양/설계 목표<textarea data-bind="nutritionTargets" rows="4">${esc(p.nutritionTargets)}</textarea></label>
      <label style="margin-top:.75rem">기타 검토사항<textarea data-bind="planningNotes" rows="5">${esc(p.planningNotes)}</textarea></label>
    </article>
    <article class="card">
      <div class="card-head"><h2>기획 포인트</h2><button class="btn primary" data-action="addRow" data-collection-name="keyPoints">+ 포인트 추가</button></div>
      <div class="table-wrap"><table><thead><tr><th>구분</th><th>내용</th><th></th></tr></thead><tbody>
        ${p.keyPoints.map(k => `<tr>
          <td><input data-collection="keyPoints" data-id="${k.id}" data-field="title" value="${attr(k.title)}" /></td>
          <td><textarea data-collection="keyPoints" data-id="${k.id}" data-field="detail" rows="3">${esc(k.detail)}</textarea></td>
          <td><button class="btn danger small" data-action="removeRow" data-collection-name="keyPoints" data-id="${k.id}">삭제</button></td>
        </tr>`).join("")}
      </tbody></table></div>
    </article>
  `;
}

function renderChecklist() {
  const p = currentProduct();
  const done = p.checklist.filter(c => c.status === "진행 완료").length;
  const progress = p.checklist.length ? (done / p.checklist.length) * 100 : 0;
  $("#checklist").innerHTML = `
    <article class="card">
      <div class="card-head">
        <div><h2>신제품 개발 진행사항 체크리스트</h2><p class="hint">개발 단계, 패키지 디자인 단계, 출시 준비 단계별 진행상태를 관리합니다. 진행 완료율: <strong>${pct(progress)}</strong></p></div>
        <div class="header-actions"><button class="btn subtle" data-action="resetChecklist">기본 항목 복원</button><button class="btn primary" data-export="checklist">체크리스트 XLSX</button></div>
      </div>
      <div class="checklist-board">
        <div class="check-row header"><span>구분</span><span>Work Flow</span><span>상세</span><span>상태</span><span>담당</span><span>기한</span><span>메모</span><span></span></div>
        ${p.checklist.map(c => `<div class="check-row">
          <input data-collection="checklist" data-id="${c.id}" data-field="category" value="${attr(c.category)}" />
          <input data-collection="checklist" data-id="${c.id}" data-field="workflow" value="${attr(c.workflow)}" />
          <textarea data-collection="checklist" data-id="${c.id}" data-field="detail" rows="2">${esc(c.detail)}</textarea>
          <select data-collection="checklist" data-id="${c.id}" data-field="status">${options(CHECK_STATUS, c.status)}</select>
          <input data-collection="checklist" data-id="${c.id}" data-field="owner" value="${attr(c.owner)}" />
          <input type="date" data-collection="checklist" data-id="${c.id}" data-field="due" value="${attr(c.due)}" />
          <textarea data-collection="checklist" data-id="${c.id}" data-field="memo" rows="2">${esc(c.memo)}</textarea>
          <button class="btn danger small" data-action="removeRow" data-collection-name="checklist" data-id="${c.id}">삭제</button>
        </div>`).join("")}
      </div>
      <button class="btn subtle full" style="margin-top:.8rem" data-action="addRow" data-collection-name="checklist">+ 체크 항목 추가</button>
    </article>
  `;
}

function renderFormulation() {
  const p = currentProduct();
  $("#formulation").innerHTML = `
    <article class="card">
      <div class="card-head">
        <div><h2>기능성 원료 함량 계산</h2><p class="hint">투입량 × 순도/유효성분 함량으로 완제품 기준 실제 함량과 목표 대비 차이를 확인합니다.</p></div>
        <button class="btn primary" data-action="addRow" data-collection-name="ingredients">+ 원료 추가</button>
      </div>
      <div class="table-wrap"><table><thead><tr><th>원료명</th><th>투입량</th><th>순도/함량 %</th><th>목표 mg</th><th>실제 mg</th><th>차이</th><th>단위</th><th>근거자료</th><th>상태</th><th>메모</th><th></th></tr></thead><tbody>
        ${p.ingredients.map(i => {
          const actual = activeMg(i); const diff = actual - num(i.targetMg); const diffPct = num(i.targetMg) ? diff / num(i.targetMg) * 100 : null;
          return `<tr>
            <td><input data-collection="ingredients" data-id="${i.id}" data-field="name" value="${attr(i.name)}" /></td>
            <td><input type="number" step="0.01" data-type="number" data-collection="ingredients" data-id="${i.id}" data-field="inputMg" value="${attr(i.inputMg)}" /></td>
            <td><input type="number" step="0.01" data-type="number" data-collection="ingredients" data-id="${i.id}" data-field="purity" value="${attr(i.purity)}" /></td>
            <td><input type="number" step="0.01" data-type="number" data-collection="ingredients" data-id="${i.id}" data-field="targetMg" value="${attr(i.targetMg)}" /></td>
            <td class="calc">${decimal(actual)} mg</td>
            <td class="calc">${diffPct == null ? "-" : `${decimal(diff)} mg (${pct(diffPct)})`}</td>
            <td><input data-collection="ingredients" data-id="${i.id}" data-field="unit" value="${attr(i.unit)}" /></td>
            <td><input data-collection="ingredients" data-id="${i.id}" data-field="source" value="${attr(i.source)}" /></td>
            <td><select data-collection="ingredients" data-id="${i.id}" data-field="status">${options(["확인 필요", "검토 중", "자료 확보", "완료"], i.status)}</select></td>
            <td><textarea data-collection="ingredients" data-id="${i.id}" data-field="memo" rows="2">${esc(i.memo)}</textarea></td>
            <td><button class="btn danger small" data-action="removeRow" data-collection-name="ingredients" data-id="${i.id}">삭제</button></td>
          </tr>`;
        }).join("")}
      </tbody></table></div>
    </article>
    ${premixSheetHtml(p, true)}
  `;
}

function renderSpecification() {
  const p = currentProduct();
  $("#specification").innerHTML = specificationSheetHtml(p, true);
}

function renderPriceSales() {
  const p = currentProduct();
  $("#priceSales").innerHTML = `
    ${priceSheetHtml(p, true)}
    <div style="height:.1rem"></div>
    ${salesSheetHtml(p, true)}
  `;
}

function renderLabelQa() {
  const p = currentProduct();
  $("#labelQa").innerHTML = `
    <div class="grid two">
      <article class="card">
        <div class="card-head"><div><h2>표시 문구 리스크 비교</h2><p class="hint">전면/후면/상세페이지/영업자료 문구의 리스크 키워드를 자동 체크합니다.</p></div><button class="btn primary" data-action="addRow" data-collection-name="claims">+ 문구 추가</button></div>
        <div class="risk-list">${p.claims.map(c => {
          const risk = analyzeClaim(c.text);
          return `<div class="risk-item">
            <div class="card-head" style="margin-bottom:.5rem"><select data-collection="claims" data-id="${c.id}" data-field="location">${options(["전면", "후면", "상세페이지", "영업자료", "기타"], c.location)}</select><span class="pill ${risk.level}">리스크 ${risk.label}</span></div>
            <label>문구<textarea data-collection="claims" data-id="${c.id}" data-field="text" rows="3">${esc(c.text)}</textarea></label>
            <label>검토 메모<input data-collection="claims" data-id="${c.id}" data-field="memo" value="${attr(c.memo)}" /></label>
            <p class="hint">감지 키워드: ${esc(risk.matches.join(", "))}</p>
            <button class="btn danger small" data-action="removeRow" data-collection-name="claims" data-id="${c.id}">삭제</button>
          </div>`;
        }).join("") || `<div class="risk-item">표시 문구를 추가하세요.</div>`}</div>
      </article>
      <article class="card">
        <h2>리스크 키워드 가이드</h2>
        <div class="risk-list" style="margin-top:.8rem">
          <div class="risk-item"><span class="pill danger">높음</span><br>처방, 치료, 질병명, 췌장염, 고지혈증, 완화, 개선, 예방, 혈당, 당뇨</div>
          <div class="risk-item"><span class="pill warn">중간</span><br>저지방, LOW FAT, 저당, 다이어트, 기능성, 감소, 면역, 관절, 피부, 장건강</div>
          <div class="risk-item"><span class="pill good">낮음</span><br>함유, 원료명, 기호성, 급여 편의, 가벼운, 데일리, 균형 영양</div>
        </div>
        <button class="btn subtle full" style="margin-top:.8rem" data-action="suggestClaims">안전한 대체 문구 제안</button>
        <div id="claimSuggestion" class="copy-box" style="margin-top:.8rem"></div>
      </article>
    </div>
    <article class="card">
      <div class="card-head"><div><h2>제조사·원료사 Q&A 관리</h2><p class="hint">요청사항, 회신기한, 상태, 회신 메모를 관리하고 리마인드 문구를 만들 수 있습니다.</p></div><button class="btn primary" data-action="addRow" data-collection-name="qa">+ Q&A 추가</button></div>
      <div class="risk-list">${p.qa.map(q => `<div class="risk-item">
        <div class="form-grid three">
          <label>업체명<input data-collection="qa" data-id="${q.id}" data-field="company" value="${attr(q.company)}" /></label>
          <label>회신기한<input type="date" data-collection="qa" data-id="${q.id}" data-field="due" value="${attr(q.due)}" /></label>
          <label>상태<select data-collection="qa" data-id="${q.id}" data-field="status">${options(QA_STATUS, q.status)}</select></label>
        </div>
        <label style="margin-top:.6rem">요청사항<textarea data-collection="qa" data-id="${q.id}" data-field="request" rows="3">${esc(q.request)}</textarea></label>
        <label style="margin-top:.6rem">회신/메모<textarea data-collection="qa" data-id="${q.id}" data-field="response" rows="3">${esc(q.response)}</textarea></label>
        <div class="header-actions" style="justify-content:flex-start;margin-top:.6rem"><button class="btn subtle small" data-action="makeReminder" data-id="${q.id}">리마인드 문구</button><button class="btn danger small" data-action="removeRow" data-collection-name="qa" data-id="${q.id}">삭제</button></div>
      </div>`).join("") || `<div class="risk-item">Q&A 항목을 추가하세요.</div>`}</div>
    </article>
  `;
}

function renderReportExport() {
  const p = currentProduct();
  const report = buildReport(p);
  $("#reportExport").innerHTML = `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>양식 모음</h2>
          <p class="hint">양식을 따로 재구성하지 않고, 실제 업무에서 보시는 흐름대로 한 곳에 모아두었습니다. 아래에서 바로 확인하고 각각 원본 양식 그대로 XLSX로 내보낼 수 있습니다.</p>
        </div>
        <div class="header-actions"><button class="btn primary" data-action="exportAllZip">전체 XLSX ZIP</button><button class="btn subtle" data-export="planning">기획안 XLSX</button><button class="btn subtle" data-export="checklist">체크리스트 XLSX</button></div>
      </div>
      <div class="stack-gap">
        ${specificationSheetHtml(p, false)}
        ${premixSheetHtml(p, false)}
        ${priceSheetHtml(p, false)}
        ${salesSheetHtml(p, false)}
      </div>
      <div class="header-actions" style="justify-content:flex-start;margin-top:1rem;flex-wrap:wrap">
        <button class="btn subtle" data-export="specification">완제품 사양서 XLSX</button>
        <button class="btn subtle" data-export="premix">프리믹스 XLSX</button>
        <button class="btn subtle" data-export="price">가격구조 XLSX</button>
        <button class="btn subtle" data-export="sales">월 예상 판매계획서 XLSX</button>
      </div>
    </article>
    <div class="grid two">
      <article class="card">
        <div class="card-head"><h2>보고용 요약</h2><button class="btn primary" data-action="copyReport">복사</button></div>
        <div id="reportText" class="report-box">${esc(report)}</div>
      </article>
      <article class="card">
        <h2>메일/메신저 템플릿</h2>
        <div class="header-actions" style="justify-content:flex-start;margin:.8rem 0">
          <button class="btn subtle" data-template="docs">자료 요청</button>
          <button class="btn subtle" data-template="gmo">GMO 확인</button>
          <button class="btn subtle" data-template="reminder">회신 리마인드</button>
          <button class="btn subtle" data-template="risk">표시문구 검토</button>
        </div>
        <textarea id="templateText" rows="14"></textarea>
        <button class="btn ghost full" style="margin-top:.7rem" data-action="copyTemplate">템플릿 복사</button>
      </article>
    </div>
  `;
}

function field(label, bind, value, type = "text", placeholder = "", readonly = false) {
  return `<label>${label}<input ${readonly ? "readonly" : ""} data-bind="${bind}" type="${type}" ${type === "number" ? 'step="0.01"' : ""} value="${attr(value ?? "")}" placeholder="${attr(placeholder)}" /></label>`;
}
function options(list, selected) { return list.map(v => `<option value="${attr(v)}" ${v === selected ? "selected" : ""}>${esc(v)}</option>`).join(""); }
function specInput(r, field) { return `<td><input data-collection="specRows" data-id="${r.id}" data-field="${field}" value="${attr(r[field])}" /></td>`; }
function specText(r, field) { return `<td><textarea data-collection="specRows" data-id="${r.id}" data-field="${field}" rows="2">${esc(r[field])}</textarea></td>`; }
function exportCard(type, title, desc) { return `<div class="export-card"><strong>${esc(title)}</strong><span>${esc(desc)}</span><button class="btn subtle full" data-export="${type}">원본 양식 그대로 XLSX</button></div>`; }

function ensureSpecificationTemplateRows(p) {
  p.specRows ||= [];
  p.packRows ||= [];
  const specByLabel = new Map((p.specRows || []).filter(r => r.item).map(r => [r.item, r]));
  const specUsed = new Set();
  const specNormalized = SPEC_TEMPLATE_ITEMS.map((label, idx) => {
    let row = specByLabel.get(label);
    if (!row) {
      const candidate = p.specRows[idx];
      if (candidate && !specUsed.has(candidate) && !SPEC_TEMPLATE_ITEMS.includes(candidate.item)) row = candidate;
    }
    if (!row || specUsed.has(row)) row = newRow("specRows");
    row.item = label;
    specUsed.add(row);
    return row;
  });
  const specExtras = (p.specRows || []).filter(r => !specUsed.has(r));
  p.specRows = [...specNormalized, ...specExtras];

  const packByLabel = new Map((p.packRows || []).filter(r => r.item).map(r => [r.item, r]));
  const packUsed = new Set();
  const packNormalized = PACK_TEMPLATE_ITEMS.map((label, idx) => {
    let row = packByLabel.get(label);
    if (!row) {
      const candidate = p.packRows[idx];
      if (candidate && !packUsed.has(candidate) && !PACK_TEMPLATE_ITEMS.includes(candidate.item)) row = candidate;
    }
    if (!row || packUsed.has(row)) row = newRow("packRows");
    row.item = label;
    packUsed.add(row);
    return row;
  });
  const packExtras = (p.packRows || []).filter(r => !packUsed.has(r));
  p.packRows = [...packNormalized, ...packExtras];
  return { specRows: specNormalized, packRows: packNormalized };
}

function spreadsheetInput(value, bind, type = "text", step = "0.01", readonly = false) {
  const read = readonly ? "readonly" : "";
  const st = type === "number" ? `step="${step}"` : "";
  return `<input class="sheet-input" ${read} data-bind="${bind}" type="${type}" ${st} value="${attr(value ?? "")}" />`;
}
function spreadsheetCell(collection, rowId, field, value, type = "text", step = "0.01", textarea = false, extraClass = "") {
  if (textarea) return `<textarea class="sheet-input ${extraClass}" data-collection="${collection}" data-id="${rowId}" data-field="${field}" rows="2">${esc(value ?? "")}</textarea>`;
  const st = type === "number" ? `step="${step}"` : "";
  return `<input class="sheet-input ${extraClass}" data-collection="${collection}" data-id="${rowId}" data-field="${field}" type="${type}" ${st} value="${attr(value ?? "")}" />`;
}

function specificationSheetHtml(p, withActions = true) {
  const normalized = ensureSpecificationTemplateRows(p);
  const specRows = normalized.specRows;
  const packRows = normalized.packRows;
  const specTotal = specRows.reduce((a, r) => a + (num(r.qtyG) || (num(p.unitWeightG) * num(r.contentPct) / 100)) * num(r.unitPriceKg) / 1000, 0) + packRows.reduce((a, r) => a + num(r.unitCostEa), 0);
  return `
    <div class="sheet-card">
      <div class="sheet-toolbar">
        <div>
          <h3>완제품 사양서 원본형 보기</h3>
          <p class="hint">보내주신 양식과 최대한 비슷하게, 항목명과 배열을 고정해 한 화면에서 바로 입력할 수 있게 구성했습니다.</p>
        </div>
        ${withActions ? `<button class="btn primary" data-export="specification">완제품 사양서 XLSX</button>` : ``}
      </div>
      <div class="sheet-wrap">
        <table class="sheet-table spec-sheet">
          <tbody>
            <tr><th colspan="3" class="sheet-section">1. 완제품 기본개요</th></tr>
            <tr class="sheet-head"><th>구분</th><th>내용</th><th>비고</th></tr>
            <tr><td class="sheet-label">품명</td><td class="sheet-yellow">${spreadsheetInput(p.name, "name")}</td><td></td></tr>
            <tr><td class="sheet-label">브랜드</td><td>${spreadsheetInput(currentBrand(p), "brand")}</td><td></td></tr>
            <tr><td class="sheet-label">ERP CODE</td><td>${spreadsheetInput(p.erpCode || "", "erpCode")}</td><td></td></tr>
            <tr><td class="sheet-label">제품분류</td><td>${spreadsheetInput(p.category || "", "category")}</td><td></td></tr>
            <tr><td class="sheet-label">제품중량(g)</td><td class="sheet-blue">${spreadsheetInput(p.unitWeightG || "", "unitWeightG", "number", "0.001")}</td><td></td></tr>
            <tr><td class="sheet-label">제품포장</td><td>${spreadsheetInput(p.packaging || p.capacity || p.form || "", "packaging")}</td><td></td></tr>
            <tr><td class="sheet-label">기타사항</td><td><textarea class="sheet-input" data-bind="specNotes" rows="2">${esc(p.specNotes || p.planningNotes || "")}</textarea></td><td>${spreadsheetInput(p.specRemark || "", "specRemark")}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="sheet-wrap" style="margin-top:.9rem">
        <table class="sheet-table spec-sheet wide">
          <tbody>
            <tr><th colspan="11" class="sheet-section">2. 완제품 기타사항</th></tr>
            <tr class="sheet-head">
              <th>구분</th><th>제조사</th><th>ERP CODE</th><th>사양</th><th>함량(%)</th><th>소요량(g)</th><th>리드타임</th><th>MOQ</th><th>입고장소</th><th>단가(/kg/원)</th><th>제조단가(ea/원)</th>
            </tr>
            ${specRows.map(r => {
              const qty = num(r.qtyG) || (num(p.unitWeightG) * num(r.contentPct) / 100);
              const cost = qty * num(r.unitPriceKg) / 1000;
              return `<tr>
                <td class="sheet-label">${esc(r.item)}</td>
                <td>${spreadsheetCell("specRows", r.id, "maker", r.maker)}</td>
                <td class="sheet-yellow">${spreadsheetCell("specRows", r.id, "erp", r.erp)}</td>
                <td>${spreadsheetCell("specRows", r.id, "spec", r.spec, "text", "0.01", true)}</td>
                <td class="sheet-blue">${spreadsheetCell("specRows", r.id, "contentPct", r.contentPct, "number", "0.001")}</td>
                <td class="sheet-green">${spreadsheetCell("specRows", r.id, "qtyG", r.qtyG, "number", "0.001")}</td>
                <td>${spreadsheetCell("specRows", r.id, "leadTime", r.leadTime)}</td>
                <td>${spreadsheetCell("specRows", r.id, "moq", r.moq)}</td>
                <td>${spreadsheetCell("specRows", r.id, "warehouse", r.warehouse)}</td>
                <td class="sheet-blue">${spreadsheetCell("specRows", r.id, "unitPriceKg", r.unitPriceKg, "number", "1")}</td>
                <td class="sheet-calc">${money(cost)}</td>
              </tr>`;
            }).join("")}
            ${packRows.map(r => `
              <tr>
                <td class="sheet-label">${esc(r.item)}</td>
                <td>${spreadsheetCell("packRows", r.id, "maker", r.maker)}</td>
                <td class="sheet-yellow"></td>
                <td>${spreadsheetCell("packRows", r.id, "spec", r.spec, "text", "0.01", true)}</td>
                <td class="sheet-blue"></td>
                <td class="sheet-green"></td>
                <td></td>
                <td>${spreadsheetCell("packRows", r.id, "moq", r.moq)}</td>
                <td>${spreadsheetCell("packRows", r.id, "warehouse", r.warehouse)}</td>
                <td></td>
                <td class="sheet-blue">${spreadsheetCell("packRows", r.id, "unitCostEa", r.unitCostEa, "number", "1")}</td>
              </tr>`).join("")}
            <tr><td class="sheet-total" colspan="10">소계</td><td class="sheet-total-value">${money(specTotal)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>`;
}

function premixSheetHtml(p, withActions = true) {
  const batch = Math.max(num(p.premixBatchG), 1);
  return `
    <div class="sheet-card">
      <div class="sheet-toolbar">
        <div><h3>프리믹스 원본형 보기</h3><p class="hint">원본 프리믹스 양식처럼 1kg/100g/10g/1g 단가와 소계를 바로 볼 수 있습니다.</p></div>
        ${withActions ? `<div class="header-actions"><button class="btn primary" data-export="premix">프리믹스 XLSX</button><button class="btn subtle" data-action="addRow" data-collection-name="premix">+ 원료 행 추가</button></div>` : ``}
      </div>
      <div class="form-grid" style="margin-bottom:.75rem">${field("프리믹스 기준 중량(g)", "premixBatchG", p.premixBatchG, "number")}</div>
      <div class="sheet-wrap">
        <table class="sheet-table premix-sheet">
          <tbody>
            <tr><th colspan="8" class="sheet-section">□ ${esc(p.name || "제품")} 프리믹스</th></tr>
            <tr><th colspan="8" class="sheet-subsection">프리믹스 (1) : ${esc(p.name || "제품")}</th></tr>
            <tr class="sheet-head"><th rowspan="2">원료명</th><th colspan="2">함량 [${batch}g] 기준</th><th rowspan="2">소계 (원)</th><th colspan="4">단가</th></tr>
            <tr class="sheet-head"><th>g</th><th>%</th><th>1KG</th><th>100G</th><th>10G</th><th>1G</th></tr>
            ${(p.premix || []).map(r => `<tr>
              <td>${spreadsheetCell("premix", r.id, "name", r.name)}</td>
              <td class="sheet-green">${spreadsheetCell("premix", r.id, "grams", r.grams, "number", "0.001")}</td>
              <td class="sheet-blue">${pct(num(r.grams) / batch * 100)}</td>
              <td class="sheet-calc">${money(premixCost(r))}</td>
              <td class="sheet-blue">${spreadsheetCell("premix", r.id, "priceKg", r.priceKg, "number", "1")}</td>
              <td>${money(num(r.priceKg) / 10)}</td>
              <td>${money(num(r.priceKg) / 100)}</td>
              <td>${money(num(r.priceKg) / 1000)}</td>
            </tr>`).join("") || `<tr><td colspan="8" class="muted">프리믹스 원료를 추가하세요.</td></tr>`}
            <tr><td class="sheet-total">합계</td><td class="sheet-total-value">${decimal(sum(p.premix, "grams"), 3)}g</td><td class="sheet-total-value">${pct(sum(p.premix, "grams") / batch * 100)}</td><td class="sheet-total-value">${money((p.premix || []).reduce((a,b)=>a+premixCost(b),0))}</td><td colspan="4"></td></tr>
          </tbody>
        </table>
      </div>
    </div>`;
}

function priceSheetHtml(p, withActions = true) {
  const total = costTotal(p);
  const results = pricePolicyResults(p);
  const general = p.pricePolicies[0] || newRow("pricePolicies");
  const event = p.pricePolicies[1] || p.pricePolicies[0] || newRow("pricePolicies");
  const gen = results[0] || priceResult(general, total);
  const evt = results[1] || priceResult(event, total);
  const getCost = (keywords) => (p.costRows || []).filter(r => keywords.some(k => (r.name || "").includes(k))).reduce((a, r) => a + num(r.amount), 0);
  return `
    <div class="sheet-card">
      <div class="sheet-toolbar">
        <div><h3>가격구조 원본형 보기</h3><p class="hint">일반정책 / 행사정책 / 원가구조를 원본 양식 흐름대로 한 화면에서 확인할 수 있습니다.</p></div>
        ${withActions ? `<div class="header-actions"><button class="btn primary" data-export="price">가격구조 XLSX</button><button class="btn subtle" data-action="addRow" data-collection-name="costRows">+ 원가 항목</button><button class="btn subtle" data-action="addRow" data-collection-name="pricePolicies">+ 가격정책</button></div>` : ``}
      </div>
      <div class="sheet-wrap">
        <table class="sheet-table price-sheet">
          <tbody>
            <tr><th colspan="11" class="sheet-section">※ ${esc(p.name || "제품")} 가격구조 ※</th></tr>
            <tr><th colspan="11" class="sheet-subsection">[${esc(p.name || "제품")}]</th></tr>
            <tr class="sheet-head"><th>구분</th><th>중량(g)</th><th>원가</th><th>공급가</th><th>정책</th><th>정책공급가</th><th>본사마진액</th><th>본사마진율</th><th>소비자가</th><th>병원마진액</th><th>병원마진율</th></tr>
            <tr>
              <td>${spreadsheetCell("pricePolicies", general.id, "name", general.name || `${p.name || "제품"} 일반정책`)}</td>
              <td class="sheet-blue">${num(p.unitWeightG)}</td>
              <td class="sheet-blue">${money(total)}</td>
              <td>${spreadsheetCell("pricePolicies", general.id, "supplyPrice", general.supplyPrice, "number", "1")}</td>
              <td>${spreadsheetCell("pricePolicies", general.id, "policy", general.policy || "3 + 1")}</td>
              <td class="sheet-calc">${money(gen.effectiveSupply)}</td>
              <td class="sheet-calc">${money(gen.companyProfit)}</td>
              <td class="sheet-calc">${pct(gen.margin)}</td>
              <td>${spreadsheetCell("pricePolicies", general.id, "retailPrice", general.retailPrice, "number", "1")}</td>
              <td class="sheet-calc">${money(gen.hospitalProfit)}</td>
              <td class="sheet-calc">${pct(gen.hospitalMargin)}</td>
            </tr>
            <tr>
              <td>${spreadsheetCell("pricePolicies", event.id, "name", event.name || `${p.name || "제품"} 행사정책`)}</td>
              <td class="sheet-blue">${num(p.unitWeightG)}</td>
              <td class="sheet-blue">${money(total)}</td>
              <td>${spreadsheetCell("pricePolicies", event.id, "supplyPrice", event.supplyPrice, "number", "1")}</td>
              <td>${spreadsheetCell("pricePolicies", event.id, "policy", event.policy || "1 + 1")}</td>
              <td class="sheet-calc">${money(evt.effectiveSupply)}</td>
              <td class="sheet-calc">${money(evt.companyProfit)}</td>
              <td class="sheet-calc">${pct(evt.margin)}</td>
              <td>${spreadsheetCell("pricePolicies", event.id, "retailPrice", event.retailPrice, "number", "1")}</td>
              <td class="sheet-calc">${money(evt.hospitalProfit)}</td>
              <td class="sheet-calc">${pct(evt.hospitalMargin)}</td>
            </tr>
            <tr><th colspan="11" class="sheet-subsection">[ 원가구조 ]</th></tr>
            <tr class="sheet-head"><th>제품명</th><th>중량(g)</th><th>OEM</th><th>자사제공원료</th><th>내피 파우치</th><th>외피 파우치</th><th>아웃박스</th><th>기타</th><th>합계</th><th colspan="2">합계(vat 포함)</th></tr>
            <tr>
              <td>${spreadsheetInput(p.name || "", "name")}</td>
              <td class="sheet-blue">${spreadsheetInput(p.unitWeightG || 0, "unitWeightG", "number", "0.001")}</td>
              <td>${money(getCost(["OEM", "제조", "제품"]))}</td>
              <td>${money(getCost(["자사"]))}</td>
              <td>${money(getCost(["내피", "포장"]))}</td>
              <td>${money(getCost(["외피", "단상자"]))}</td>
              <td>${money(getCost(["아웃"]))}</td>
              <td>${money((p.costRows || []).filter(r => !["OEM","제조","제품","자사","내피","포장","외피","단상자","아웃"].some(k => (r.name || "").includes(k))).reduce((a,b)=>a+num(b.amount),0))}</td>
              <td class="sheet-total-value">${money(total)}</td>
              <td class="sheet-total-value" colspan="2">${money(total * 1.1)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="table-wrap" style="margin-top:.9rem"><table><thead><tr><th>원가 항목</th><th>금액/개</th><th>메모</th><th></th></tr></thead><tbody>${(p.costRows || []).map(r => `<tr><td><input data-collection="costRows" data-id="${r.id}" data-field="name" value="${attr(r.name)}" /></td><td><input type="number" step="1" data-type="number" data-collection="costRows" data-id="${r.id}" data-field="amount" value="${attr(r.amount)}" /></td><td><input data-collection="costRows" data-id="${r.id}" data-field="memo" value="${attr(r.memo)}" /></td><td><button class="btn danger small" data-action="removeRow" data-collection-name="costRows" data-id="${r.id}">삭제</button></td></tr>`).join("")}</tbody></table></div>
    </div>`;
}

function salesSheetHtml(p, withActions = true) {
  const sales = p.salesPlan || [];
  const shown = [sales[0] || {month:"04월", item:`본품[${p.capacity || ""}]`, unit:"ea", qty:0, memo:""}, sales[1] || {month:"05월", item:`본품[${p.capacity || ""}]`, unit:"ea", qty:0, memo:""}, sales[2] || {month:"06월", item:`본품[${p.capacity || ""}]`, unit:"ea", qty:0, memo:""}];
  return `
    <div class="sheet-card">
      <div class="sheet-toolbar">
        <div><h3>월 예상 판매계획서 원본형 보기</h3><p class="hint">04~06월 중심 구조와 비고 문구를 원본 양식처럼 유지했습니다.</p></div>
        ${withActions ? `<div class="header-actions"><button class="btn primary" data-export="sales">판매계획 XLSX</button><button class="btn subtle" data-action="addRow" data-collection-name="salesPlan">+ 월 추가</button></div>` : ``}
      </div>
      <div class="sheet-wrap">
        <table class="sheet-table sales-sheet">
          <tbody>
            <tr><th colspan="5" class="sheet-section">${esc(p.name || "제품")} 月 판매계획서</th></tr>
            <tr class="sheet-head"><th>제품명</th><th>${esc(shown[0].month || "04월")}</th><th>${esc(shown[1].month || "05월")}</th><th>${esc(shown[2].month || "06월")}</th><th>비고</th></tr>
            <tr>
              <td class="sheet-label">${esc(p.name || "제품")}</td>
              <td class="sheet-green">${shown[0].id ? spreadsheetCell("salesPlan", shown[0].id, "qty", shown[0].qty, "number", "1") : num(shown[0].qty)}<div class="sheet-mini">${shown[0].id ? spreadsheetCell("salesPlan", shown[0].id, "item", shown[0].item) : esc(shown[0].item)}</div></td>
              <td class="sheet-green">${shown[1].id ? spreadsheetCell("salesPlan", shown[1].id, "qty", shown[1].qty, "number", "1") : num(shown[1].qty)}<div class="sheet-mini">${shown[1].id ? spreadsheetCell("salesPlan", shown[1].id, "item", shown[1].item) : esc(shown[1].item)}</div></td>
              <td class="sheet-green">${shown[2].id ? spreadsheetCell("salesPlan", shown[2].id, "qty", shown[2].qty, "number", "1") : num(shown[2].qty)}<div class="sheet-mini">${shown[2].id ? spreadsheetCell("salesPlan", shown[2].id, "item", shown[2].item) : esc(shown[2].item)}</div></td>
              <td>${shown[0].id ? spreadsheetCell("salesPlan", shown[0].id, "memo", shown[0].memo || "런칭 예정", "text", "0.01", true) : esc(shown[0].memo)}</td>
            </tr>
            <tr><td colspan="5" class="sheet-note">** 런칭 예정 및 초도 판매계획을 입력하세요 **</td></tr>
            <tr><td colspan="5" class="sheet-note">** 과재고 시 추가 발주 없이 다음달로 이월하여 판매 진행 **</td></tr>
            <tr><td colspan="5" class="sheet-note">** 런칭 후 약 2주간 판매현황 지속 모니터링 필요 **</td></tr>
          </tbody>
        </table>
      </div>
      ${(sales.length > 3) ? `<div class="table-wrap" style="margin-top:.9rem"><table><thead><tr><th>월</th><th>제품/규격</th><th>단위</th><th>수량</th><th>비고</th><th></th></tr></thead><tbody>${sales.map(r => `<tr><td><input data-collection="salesPlan" data-id="${r.id}" data-field="month" value="${attr(r.month)}" /></td><td><input data-collection="salesPlan" data-id="${r.id}" data-field="item" value="${attr(r.item)}" /></td><td><input data-collection="salesPlan" data-id="${r.id}" data-field="unit" value="${attr(r.unit)}" /></td><td><input type="number" step="1" data-type="number" data-collection="salesPlan" data-id="${r.id}" data-field="qty" value="${attr(r.qty)}" /></td><td><input data-collection="salesPlan" data-id="${r.id}" data-field="memo" value="${attr(r.memo)}" /></td><td><button class="btn danger small" data-action="removeRow" data-collection-name="salesPlan" data-id="${r.id}">삭제</button></td></tr>`).join("")}</tbody></table></div>` : ``}
    </div>`;
}

function analyzeClaim(text = "") {
  const lower = text.toLowerCase();
  const high = HIGH_RISK.filter(w => lower.includes(w.toLowerCase()));
  const mid = MID_RISK.filter(w => lower.includes(w.toLowerCase()));
  const low = LOW_RISK.filter(w => lower.includes(w.toLowerCase()));
  if (high.length) return { level: "danger", label: "높음", matches: high };
  if (mid.length) return { level: "warn", label: "중간", matches: mid };
  return { level: "good", label: low.length ? "낮음" : "확인", matches: low.length ? low : ["특이 키워드 없음"] };
}
function activeMg(i) { return num(i.inputMg) * num(i.purity) / 100; }
function sum(rows, field) { return (rows || []).reduce((acc, row) => acc + num(row[field]), 0); }
function costTotal(p) { return sum(p.costRows, "amount"); }
function premixCost(i) { return num(i.grams) * num(i.priceKg) / 1000; }
function pricePolicyResults(p) {
  const totalCost = costTotal(p);
  return p.pricePolicies.map(policy => {
    const ratio = num(policy.totalQty) ? num(policy.paidQty) / num(policy.totalQty) : 1;
    const effectiveSupply = num(policy.supplyPrice) * ratio;
    const companyProfit = effectiveSupply - totalCost;
    const margin = effectiveSupply ? companyProfit / effectiveSupply * 100 : null;
    const hospitalProfit = num(policy.retailPrice) - effectiveSupply;
    const hospitalMargin = num(policy.retailPrice) ? hospitalProfit / num(policy.retailPrice) * 100 : null;
    return { effectiveSupply, companyProfit, margin, hospitalProfit, hospitalMargin };
  });
}
function priceResult(policy = {}, totalCost = 0) {
  const ratio = num(policy.totalQty) ? num(policy.paidQty) / num(policy.totalQty) : 1;
  const effectiveSupply = num(policy.supplyPrice) * ratio;
  const companyProfit = effectiveSupply - totalCost;
  const margin = effectiveSupply ? companyProfit / effectiveSupply * 100 : null;
  const hospitalProfit = num(policy.retailPrice) - effectiveSupply;
  const hospitalMargin = num(policy.retailPrice) ? hospitalProfit / num(policy.retailPrice) * 100 : null;
  return { effectiveSupply, companyProfit, margin, hospitalProfit, hospitalMargin };
}
function buildRiskItems(p) {
  const items = [];
  p.claims.forEach(c => {
    const risk = analyzeClaim(c.text);
    if (risk.level !== "good") items.push(`${c.location || "문구"}: ${risk.label} 리스크 키워드 감지 (${risk.matches.join(", ")})`);
  });
  p.ingredients.forEach(i => {
    if (num(i.targetMg) && activeMg(i) < num(i.targetMg) * 0.8) items.push(`${i.name || "원료"}: 목표 함량 대비 80% 미만`);
    if (["확인 필요", "검토 중"].includes(i.status)) items.push(`${i.name || "원료"}: 함량/근거자료 ${i.status}`);
  });
  if (p.docs.some(d => !d.checked)) items.push(`미확보 서류 ${p.docs.filter(d => !d.checked).length}건`);
  if (p.qa.some(q => q.status !== "완료")) items.push(`미회신 또는 검토 중 Q&A ${p.qa.filter(q => q.status !== "완료").length}건`);
  return [...new Set(items)];
}
function buildNextActions(p) {
  const actions = [];
  if (p.checklist.some(c => c.status !== "진행 완료")) actions.push("체크리스트 미완료 항목별 담당/기한 확정");
  if (p.docs.some(d => !d.checked)) actions.push("미확보 서류를 제조사/원료사에 요청");
  if (p.ingredients.some(i => ["확인 필요", "검토 중"].includes(i.status))) actions.push("기능성 원료 투입량, 순도, 시험성적서 근거 확인");
  if (p.claims.some(c => analyzeClaim(c.text).level !== "good")) actions.push("표시 문구의 소비자 오인 및 법적 표시사항 리스크 검토");
  if (!p.pricePolicies.length || !costTotal(p)) actions.push("원가구조와 가격정책 입력 후 마진 시뮬레이션");
  if (!actions.length) actions.push("최종 보고요약과 발주/출시 준비 자료 정리");
  return actions;
}

function buildReport(p) {
  const risks = buildRiskItems(p);
  const actions = buildNextActions(p);
  const firstPolicy = pricePolicyResults(p)[0];
  const missingDocs = p.docs.filter(d => !d.checked).map(d => d.name);
  const conclusion = risks.length
    ? "출시 방향은 검토 가능하나, 근거자료·표시문구·원가 조건 확인 후 최종 확정이 필요합니다."
    : "현재 입력 기준으로는 출시 준비 단계로 진행 가능한 상태입니다.";
  return `[${p.name || "제품명 미입력"} 제품기획 요약]\n\n` +
    `1. 결론\n- ${conclusion}\n\n` +
    `2. 제품 개요\n- 브랜드: ${currentBrand(p)}\n- 제조사: ${p.maker || "-"}\n- 제형/용량: ${p.form || "-"} / ${p.capacity || "-"}\n- 제품분류: ${p.category || "-"}\n- 현재 단계: ${p.stage || "-"}\n\n` +
    `3. 기획 방향\n- 컨셉: ${p.conceptTitle || "-"}\n- 타깃: ${p.targetCustomer || "-"}\n- 핵심 설명: ${p.conceptStatement || "-"}\n\n` +
    `4. 주요 검토사항\n- 미확보 서류: ${missingDocs.length ? missingDocs.join(", ") : "없음"}\n- 리스크/확인 필요: ${risks.length ? risks.join(" / ") : "없음"}\n\n` +
    `5. 원가/가격\n- 총 원가: ${money(costTotal(p))}\n- 첫 정책 기준 마진율: ${firstPolicy?.margin == null ? "-" : pct(firstPolicy.margin)}\n\n` +
    `6. 다음 액션\n${actions.map(a => `- ${a}`).join("\n")}\n\n` +
    `7. 메모\n- ${p.decisionMemo || "-"}`;
}

function docsTemplate(p) {
  return `안녕하세요.\n\n${p.name || "해당 제품"} 검토와 관련하여 아래 자료 확인 및 공유 부탁드립니다.\n\n1. 원료 COA\n2. 시험성적서\n3. 수입신고필증\n4. 원산지 확인서\n5. GMO 관련 확인서 또는 비사용 확인 자료\n6. 원료 규격서/MSDS\n7. 성분등록증 또는 관련 등록 자료\n\n제품 표시사항 및 내부 검토에 필요한 자료인 만큼, 가능하신 범위에서 확인 후 회신 부탁드립니다.\n\n감사합니다.`;
}
function gmoTemplate(p) {
  return `안녕하세요.\n\n${p.name || "해당 제품"}의 GMO 관련 표시사항 검토를 위해 추가 확인 요청드립니다.\n\n1. 해당 원료의 원재료가 GMO 유래인지 여부\n2. 최종 원료 기준으로 GMO 관련 확인 가능한 자료 보유 여부\n3. 국내 수입·유통·사용 승인 원료에 해당하는지 확인 가능한 자료\n4. COA, 수입신고필증, 원산지 확인서 등 관련 자료 공유 가능 여부\n\n상기 내용은 패키지 표시사항 및 소비자 오인 가능성 검토를 위한 확인 목적입니다.\n검토 후 회신 부탁드립니다.\n\n감사합니다.`;
}
function reminderTemplate(q, p) {
  return `안녕하세요.\n\n이전에 요청드린 ${p.name || "제품"} 관련 아래 내용에 대해 추가 확인차 연락드립니다.\n\n요청사항: ${q?.request || "미회신 요청사항"}\n\n제품 검토 일정상 해당 내용 확인이 필요하여, 현재 확인 가능하신 범위에서 회신 부탁드립니다.\n확인에 시간이 더 필요한 경우 예상 회신 일정만 먼저 공유해 주시면 감사하겠습니다.\n\n감사합니다.`;
}
function riskTemplate(p) {
  const claims = p.claims.map(c => `- ${c.location}: ${c.text}`).join("\n") || "- 검토 문구 미입력";
  return `안녕하세요.\n\n${p.name || "해당 제품"} 표시 문구와 관련하여 아래 문구 사용 가능 여부 및 리스크 검토를 부탁드립니다.\n\n${claims}\n\n특히 소비자 오인 가능성, 기능성/처방 제품으로 해석될 여지, 사료 표시사항 기준상 문제 소지가 있는지 함께 확인 부탁드립니다.\n\n감사합니다.`;
}

function autoWritePlanning(p) {
  const category = p.category || "반려동물 제품";
  const form = p.form || p.capacity || "제품";
  const target = p.targetCustomer || "해당 제품의 급여 목적과 사용 상황을 고려하는 보호자";
  const ingredients = (p.ingredients || []).map(i => i.name).filter(Boolean).slice(0, 4);
  const keyIngredientLine = ingredients.length ? ingredients.join(", ") : "주요 원료 및 영양 설계";
  const nutrition = p.nutritionTargets || "제품 기준 영양성분 목표와 제조 편차를 확인하여 최종 확정 예정";
  const notes = p.planningNotes || "표시 문구는 시험성적서, 원료 자료, 제조사 회신을 확인한 뒤 최종 확정 예정";
  const title = p.conceptTitle || `${p.name || "신규 제품"} 기획안`;
  p.conceptTitle = title;
  if (!p.targetCustomer) p.targetCustomer = target;
  p.conceptStatement = `${title}\n\n${target}를 위해 ${form} 형태로 설계한 ${category}입니다.\n"${p.productPromise || `${keyIngredientLine}를 중심으로 제품 특성과 급여 편의성을 함께 고려한 제품`} "\n\n1. 제품 기획 방향\n- 제품명: ${p.name || "미정"}\n- 제형/용량: ${p.form || "미정"} / ${p.capacity || "미정"}\n- 제조사: ${p.maker || "확인 필요"}\n\n2. 핵심 설계 포인트\n${(p.keyPoints || []).filter(k => k.title || k.detail).map((k, idx) => `- ${idx + 1}) ${k.title || "포인트"}: ${k.detail || "세부 내용 확인 필요"}`).join("\n") || `- ${keyIngredientLine} 중심으로 제품 차별화 포인트 검토`}\n\n3. 영양/성분 목표\n- ${nutrition.replace(/\n/g, "\n- ")}\n\n4. 원료 및 근거자료 확인\n${(p.ingredients || []).slice(0, 6).map(i => `- ${i.name || "원료"}: 투입량 ${i.inputMg || 0}${i.unit ? ` ${i.unit}` : ""}, 순도/함량 ${i.purity || 0}%, 상태 ${i.status || "확인 필요"}`).join("\n") || "- 주요 원료별 COA, 규격서, 시험성적서 확인 필요"}\n\n5. 기타 검토사항\n- ${notes.replace(/\n/g, "\n- ")}`;
  if (!p.fullIngredients) {
    const names = [
      ...(p.specRows || []).map(r => r.item),
      ...(p.ingredients || []).map(i => i.name),
      ...(p.premix || []).map(i => i.name)
    ].filter(Boolean);
    p.fullIngredients = [...new Set(names)].join(", ");
  }
  if (!p.planningNotes) p.planningNotes = notes;
}

function getByPath(obj, path) { return path.split(".").reduce((o, k) => o?.[k], obj); }
function setByPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  keys.slice(0, -1).forEach(k => { cur[k] ||= {}; cur = cur[k]; });
  cur[keys[keys.length - 1]] = value;
}
function getItem(collection, id) { return (currentProduct()[collection] || []).find(item => item.id === id); }
function newRow(collection) {
  const map = {
    keyPoints: { id: uid(), title: "", detail: "" },
    checklist: { id: uid(), category: "", workflow: "", detail: "", status: "요청 전", owner: "", due: "", memo: "" },
    ingredients: { id: uid(), name: "", inputMg: 0, purity: 100, targetMg: 0, unit: "mg/개", source: "", status: "확인 필요", memo: "" },
    premix: { id: uid(), name: "", grams: 0, priceKg: 0, memo: "" },
    specRows: { id: uid(), item: "", maker: "", erp: "", spec: "", contentPct: 0, qtyG: 0, leadTime: "", moq: "", warehouse: "", unitPriceKg: 0, memo: "" },
    packRows: { id: uid(), item: "", maker: "", spec: "", moq: "", warehouse: "", unitCostEa: 0, memo: "" },
    costRows: { id: uid(), name: "", amount: 0, memo: "" },
    pricePolicies: { id: uid(), name: "", supplyPrice: 0, policy: "", paidQty: 1, totalQty: 1, retailPrice: 0 },
    salesPlan: { id: uid(), month: "", item: "", unit: "ea", qty: 0, memo: "" },
    claims: { id: uid(), location: "전면", text: "", memo: "" },
    qa: { id: uid(), company: "", request: "", due: "", status: "요청 전", response: "" }
  };
  return { ...map[collection], id: uid() };
}

function attachEvents() {
  document.addEventListener("click", async (e) => {
    const productItem = e.target.closest(".product-item");
    if (productItem) {
      selectedId = productItem.dataset.productId;
      saveState();
      renderAll();
      return;
    }
    const tab = e.target.closest(".tab");
    if (tab) {
      $$(".tab").forEach(t => t.classList.remove("active"));
      $$(".panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      $("#" + tab.dataset.tab).classList.add("active");
      return;
    }
    const exportBtn = e.target.closest("[data-export]");
    if (exportBtn) {
      exportXlsx(exportBtn.dataset.export);
      return;
    }
    const templateBtn = e.target.closest("[data-template]");
    if (templateBtn) {
      const p = currentProduct();
      const map = { docs: docsTemplate(p), gmo: gmoTemplate(p), reminder: reminderTemplate(null, p), risk: riskTemplate(p) };
      $("#templateText").value = map[templateBtn.dataset.template] || "";
      return;
    }
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const p = currentProduct();
    const action = btn.dataset.action;
    if (action === "addProduct") {
      const product = baseProduct({ name: "신규 제품", brand: DEFAULT_BRAND_NAME });
      state.products.unshift(product);
      selectedId = product.id;
      saveState();
      renderAll();
    } else if (action === "sampleProduct") {
      const product = sampleProduct();
      state.products.unshift(product);
      selectedId = product.id;
      saveState();
      renderAll();
    } else if (action === "deleteProduct") {
      if (state.products.length <= 1) return toast("제품은 최소 1개가 필요합니다.");
      if (!confirm(`${p.name || "현재 제품"}을 삭제할까요?`)) return;
      state.products = state.products.filter(item => item.id !== p.id);
      selectedId = state.products[0].id;
      saveState();
      renderAll();
    } else if (action === "addRow") {
      const c = btn.dataset.collectionName;
      p[c] ||= [];
      p[c].push(newRow(c));
      saveState();
      renderAll();
    } else if (action === "removeRow") {
      const c = btn.dataset.collectionName;
      p[c] = (p[c] || []).filter(row => row.id !== btn.dataset.id);
      saveState();
      renderAll();
    } else if (action === "resetChecklist") {
      if (!confirm("기본 체크리스트 항목을 다시 넣을까요? 기존 체크리스트는 대체됩니다.")) return;
      p.checklist = defaultChecklist();
      saveState();
      renderAll();
    } else if (action === "autoWritePlan") {
      autoWritePlanning(p);
      saveState();
      renderAll();
      toast("기획안 초안을 자동 작성했습니다.");
    } else if (action === "suggestClaims") {
      const box = $("#claimSuggestion");
      box.textContent = "권장 방향\n- 질병명, 치료/개선/예방 표현은 피하고 원료·영양·급여 편의 중심으로 표현\n- 정량 수치는 시험성적서와 생산 편차를 확인한 뒤 보조 설명 영역에 제한적으로 사용\n- 제품의 실제 지위가 처방식이 아니라면 질환 상황을 직접 지칭하는 문구는 보수적으로 검토\n\n예시 문구\n- 가볍게 급여하기 좋은 저지방 타입\n- 데일리 급여를 고려한 균형 영양 설계\n- 원료와 영양 밸런스를 고려한 습식 사료";
    } else if (action === "makeReminder") {
      const q = p.qa.find(item => item.id === btn.dataset.id);
      const text = reminderTemplate(q, p);
      const template = $("#templateText");
      if (template) template.value = text;
      await navigator.clipboard?.writeText(text);
      toast("리마인드 문구를 만들고 복사했습니다.");
    } else if (action === "copyReport") {
      await navigator.clipboard?.writeText(buildReport(p));
      toast("보고요약을 복사했습니다.");
    } else if (action === "copyTemplate") {
      await navigator.clipboard?.writeText($("#templateText").value || "");
      toast("템플릿을 복사했습니다.");
    } else if (action === "exportJson") {
      downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }), `sb-product-planner-backup-${today()}.json`);
    } else if (action === "exportAllZip") {
      await exportAllZip();
    }
  });

  document.addEventListener("input", (e) => {
    const target = e.target;
    if (target.matches("[data-bind]")) {
      setByPath(currentProduct(), target.dataset.bind, target.type === "number" ? num(target.value) : target.value);
      scheduleSave();
    } else if (target.matches("[data-collection]")) {
      const item = getItem(target.dataset.collection, target.dataset.id);
      if (!item) return;
      item[target.dataset.field] = target.dataset.type === "number" || target.type === "number" ? num(target.value) : target.value;
      scheduleSave();
    }
  });

  document.addEventListener("change", (e) => {
    const target = e.target;
    if (target.matches("input[type='checkbox'][data-collection]")) {
      const item = getItem(target.dataset.collection, target.dataset.id);
      if (!item) return;
      item[target.dataset.field] = target.checked;
      saveState();
      renderAll();
    } else if (target.matches("select[data-bind]")) {
      setByPath(currentProduct(), target.dataset.bind, target.value);
      saveState();
      renderAll();
    } else if (target.matches("select[data-collection]")) {
      const item = getItem(target.dataset.collection, target.dataset.id);
      if (!item) return;
      item[target.dataset.field] = target.value;
      saveState();
      renderAll();
    }
  });

  $("#productSearch").addEventListener("input", renderProducts);
  $("#importFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported.products) || !imported.products.length) throw new Error("products 없음");
      state = { version: APP_VERSION, selectedId: imported.selectedId, products: imported.products.map(migrateProduct) };
      selectedId = state.selectedId || state.products[0].id;
      saveState();
      renderAll();
      toast("가져오기를 완료했습니다.");
    } catch (err) {
      console.warn(err);
      toast("가져오기 실패: JSON 파일을 확인하세요.");
    }
  });
}

// XLSX export. Uses the uploaded original Excel files as immutable templates and rewrites only selected cell values.
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const TEMPLATE_META = [
  { type: "planning", title: "기획안", filenamePrefix: "기획안" },
  { type: "checklist", title: "신제품 개발 진행사항 체크리스트", filenamePrefix: "개발체크리스트" },
  { type: "specification", title: "완제품 사양서", filenamePrefix: "완제품사양서" },
  { type: "price", title: "가격구조", filenamePrefix: "가격구조" },
  { type: "sales", title: "월 예상 판매계획서", filenamePrefix: "월예상판매계획" },
  { type: "premix", title: "프리믹스", filenamePrefix: "프리믹스" }
];

function exportXlsx(type) {
  const p = currentProduct();
  if (type === "planning" && !p.conceptStatement) autoWritePlanning(p);
  const def = exportDefinitions(p).find(d => d.type === type);
  if (!def) return;
  const blob = makeTemplateXlsx(type, p);
  downloadBlob(blob, def.filename);
  saveState();
  toast(`${def.title} XLSX를 다운로드했습니다.`);
}
async function exportAllZip() {
  const p = currentProduct();
  if (!p.conceptStatement) autoWritePlanning(p);
  const files = [];
  for (const def of exportDefinitions(p)) {
    const buffer = await makeTemplateXlsx(def.type, p).arrayBuffer();
    files.push({ path: def.filename, data: new Uint8Array(buffer) });
  }
  files.push({ path: `JSON_백업_${safeName(p.name)}_${today()}.json`, data: new TextEncoder().encode(JSON.stringify(state, null, 2)) });
  const zip = makeZip(files, "application/zip");
  downloadBlob(zip, `SB_제품기획_원본양식_${safeName(p.name)}_${today()}.zip`);
  saveState();
  toast("전체 XLSX ZIP을 다운로드했습니다.");
}
function exportDefinitions(p) {
  return TEMPLATE_META.map(meta => ({
    ...meta,
    filename: `${meta.filenamePrefix}_${safeName(p.name)}.xlsx`
  }));
}
function makeTemplateXlsx(type, p) {
  const pack = window.SB_TEMPLATE_PACKS?.[type];
  if (!pack) {
    const fallback = exportDefinitions(p).find(d => d.type === type);
    return makeXlsx(fallback?.sheets || []);
  }
  const files = pack.entries.map(([path, b64]) => ({ path, data: base64ToBytes(b64) }));
  const changes = buildTemplateChanges(type, p);
  for (const change of changes) {
    const file = files.find(f => f.path === change.sheetPath);
    if (!file) continue;
    const xmlText = bytesToText(file.data);
    file.data = textBytes(applyCellChanges(xmlText, change.cells));
  }
  const workbook = files.find(f => f.path === "xl/workbook.xml");
  if (workbook) workbook.data = textBytes(forceWorkbookRecalc(bytesToText(workbook.data)));
  return makeZip(files, XLSX_MIME);
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function bytesToText(bytes) { return new TextDecoder("utf-8").decode(bytes); }
function buildTemplateChanges(type, p) {
  if (type === "planning") return buildPlanningChanges(p);
  if (type === "checklist") return [{ sheetPath: "xl/worksheets/sheet1.xml", cells: checklistCells(p) }];
  if (type === "specification") return [{ sheetPath: "xl/worksheets/sheet1.xml", cells: specificationCells(p) }];
  if (type === "price") return [{ sheetPath: "xl/worksheets/sheet1.xml", cells: priceCells(p) }];
  if (type === "sales") return [{ sheetPath: "xl/worksheets/sheet1.xml", cells: salesCells(p) }];
  if (type === "premix") return [{ sheetPath: "xl/worksheets/sheet1.xml", cells: premixCells(p) }];
  return [];
}
function buildPlanningChanges(p) {
  const cells = planningCells(p);
  return [
    { sheetPath: "xl/worksheets/sheet1.xml", cells },
    { sheetPath: "xl/worksheets/sheet2.xml", cells }
  ];
}
function textCell(ref, value) { return { ref, value: value ?? "", kind: "text" }; }
function numberCell(ref, value) { return { ref, value: Number.isFinite(Number(value)) ? Number(value) : 0, kind: "number" }; }
function formulaCell(ref, formula, cached = 0) { return { ref, formula, value: Number.isFinite(Number(cached)) ? Number(cached) : 0, kind: "formula" }; }
function planningCells(p) {
  const concept = p.conceptStatement || `${p.conceptTitle || p.name || "제품 기획안"}\n\n${p.targetCustomer || "목표 고객"}를 위한 제품으로, 주요 원료와 영양 설계를 바탕으로 제품 차별화 포인트를 검토합니다.`;
  return [
    textCell("B1", p.maker || ""),
    textCell("B2", currentBrand(p)),
    textCell("D2", p.name || ""),
    textCell("F2", p.capacity || ""),
    textCell("B3", concept),
    textCell("B5", p.fullIngredients || "")
  ];
}
function checklistCells(p) {
  const cells = [];
  const rows = p.checklist || [];
  for (let i = 0; i < 58; i++) {
    const r = rows[i] || {};
    const row = i + 3;
    cells.push(textCell(`B${row}`, r.category || ""));
    cells.push(textCell(`C${row}`, r.workflow || ""));
    cells.push(textCell(`D${row}`, r.detail || ""));
    cells.push(textCell(`E${row}`, isActiveStatus(r.status) ? "○" : ""));
    cells.push(textCell(`F${row}`, r.status === "진행 완료" ? "○" : ""));
  }
  const grouped = summarizeChecklist(rows).slice(0, 23);
  for (let i = 0; i < 23; i++) {
    const r = grouped[i] || {};
    const row = i + 3;
    cells.push(textCell(`H${row}`, r.category || ""));
    cells.push(textCell(`I${row}`, r.workflow || ""));
    cells.push(textCell(`J${row}`, r.active ? "○" : ""));
    cells.push(textCell(`K${row}`, r.done ? "○" : ""));
  }
  return cells;
}
function isActiveStatus(status) { return ["진행중", "확인 필요", "회신 대기", "추가 확인", "내부 검토"].includes(status); }
function summarizeChecklist(rows) {
  const map = new Map();
  (rows || []).forEach(r => {
    const key = `${r.category || ""}||${r.workflow || ""}`;
    if (!map.has(key)) map.set(key, { category: r.category || "", workflow: r.workflow || "", active: false, done: false });
    const item = map.get(key);
    if (isActiveStatus(r.status)) item.active = true;
    if (r.status === "진행 완료") item.done = true;
  });
  return [...map.values()].filter(r => r.category || r.workflow);
}
function specificationCells(p) {
  const normalized = ensureSpecificationTemplateRows(p);
  const specRows = normalized.specRows;
  const packRows = normalized.packRows;
  const cells = [
    textCell("G6", p.name || ""),
    textCell("G7", currentBrand(p)),
    textCell("G8", p.erpCode || ""),
    textCell("G9", p.category || ""),
    numberCell("G10", num(p.unitWeightG) ? num(p.unitWeightG) / 1000 : 0),
    textCell("G11", p.packaging || p.capacity || p.form || ""),
    textCell("G12", p.specNotes || p.planningNotes || ""),
    textCell("Z12", p.specRemark || "")
  ];
  for (let i = 0; i < 10; i++) {
    const r = specRows[i] || {};
    const row = 17 + i;
    cells.push(textCell(`B${row}`, r.item || ""));
    cells.push(textCell(`G${row}`, r.maker || (i === 0 ? p.maker || "" : "")));
    cells.push(textCell(`J${row}`, r.erp || ""));
    cells.push(textCell(`M${row}`, r.spec || ""));
    cells.push(numberCell(`R${row}`, num(r.contentPct)));
    cells.push(numberCell(`S${row}`, num(r.qtyG)));
    cells.push(textCell(`T${row}`, r.leadTime || ""));
    cells.push(textCell(`V${row}`, r.moq || ""));
    cells.push(textCell(`X${row}`, r.warehouse || ""));
    cells.push(numberCell(`AA${row}`, num(r.unitPriceKg)));
    cells.push(numberCell(`AB${row}`, (num(r.qtyG) || (num(p.unitWeightG) * num(r.contentPct) / 100)) * num(r.unitPriceKg) / 1000));
  }
  for (let i = 0; i < 12; i++) {
    const r = packRows[i] || {};
    const row = 27 + i;
    cells.push(textCell(`B${row}`, r.item || ""));
    cells.push(textCell(`G${row}`, r.maker || ""));
    cells.push(textCell(`M${row}`, r.spec || ""));
    cells.push(textCell(`V${row}`, r.moq || ""));
    cells.push(textCell(`X${row}`, r.warehouse || ""));
    cells.push(numberCell(`AB${row}`, num(r.unitCostEa)));
  }
  const specTotal = specRows.reduce((a, r) => a + (num(r.qtyG) || (num(p.unitWeightG) * num(r.contentPct) / 100)) * num(r.unitPriceKg) / 1000, 0) + packRows.reduce((a, r) => a + num(r.unitCostEa), 0);
  cells.push(numberCell("AB39", specTotal));
  return cells;
}

function priceCells(p) {
  const cells = [];
  const total = costTotal(p);
  const general = p.pricePolicies[0] || {};
  const event = p.pricePolicies[1] || p.pricePolicies[0] || {};
  const genR = priceResult(general, total);
  const evtR = priceResult(event, total);
  cells.push(textCell("B2", `※ ${p.name || "제품"} 가격구조 ※`));
  cells.push(textCell("B4", `[${p.name || "제품"}]`));
  addPolicyCells(cells, 6, `${p.name || "제품"} 일반정책`, general, total, genR, "E6");
  addPolicyCells(cells, 7, `${p.name || "제품"} 행사정책`, event, total, evtR, "E7");
  const getCost = (keyword) => (p.costRows || []).filter(r => (r.name || "").includes(keyword)).reduce((a, r) => a + num(r.amount), 0);
  cells.push(textCell("B12", p.name || ""));
  cells.push(numberCell("C12", num(p.unitWeightG)));
  cells.push(numberCell("D12", getCost("OEM") || getCost("제조") || getCost("제품")));
  cells.push(numberCell("E12", getCost("자사")));
  cells.push(numberCell("F12", getCost("내피") || getCost("포장")));
  cells.push(numberCell("G12", getCost("외피") || getCost("단상자")));
  cells.push(numberCell("H12", getCost("아웃")));
  cells.push(formulaCell("I12", "SUM(D12:H12)", total));
  cells.push(formulaCell("J12", "I12*1.1", total * 1.1));
  addPolicyCells(cells, 16, p.name || "제품", general, total * 1.1, genR, "E16", true);
  addPolicyCells(cells, 20, p.name || "제품", event, total * 1.1, evtR, "E20", true);
  cells.push(formulaCell("D16", "J12", total * 1.1));
  cells.push(formulaCell("D20", "D16", total * 1.1));
  return cells;
}
function addPolicyCells(cells, row, label, policy, cost, calc, supplyRef, isBottom = false) {
  const paid = Math.max(num(policy.paidQty) || (row === 7 || row === 20 ? 1 : 3), 1);
  const totalQty = Math.max(num(policy.totalQty) || (row === 7 || row === 20 ? 2 : 4), 1);
  cells.push(textCell(`B${row}`, policy.name || label));
  cells.push(numberCell(`C${row}`, num(currentProduct().unitWeightG)));
  if (!isBottom) cells.push(numberCell(`D${row}`, cost));
  cells.push(numberCell(`E${row}`, num(policy.supplyPrice)));
  cells.push(textCell(`F${row}`, policy.policy || `${paid} + ${totalQty - paid}`));
  cells.push(formulaCell(`G${row}`, `${supplyRef}*${paid}/${totalQty}`, calc.effectiveSupply));
  cells.push(formulaCell(`H${row}`, `G${row}-D${row}`, calc.companyProfit));
  cells.push(formulaCell(`I${row}`, `H${row}/G${row}`, calc.margin == null ? 0 : calc.margin / 100));
  cells.push(numberCell(`J${row}`, num(policy.retailPrice)));
  cells.push(formulaCell(`K${row}`, `J${row}-G${row}`, calc.hospitalProfit));
  cells.push(formulaCell(`L${row}`, `K${row}/J${row}`, calc.hospitalMargin == null ? 0 : calc.hospitalMargin / 100));
}
function salesCells(p) {
  const sales = firstN(p.salesPlan || [], 3);
  return [
    textCell("B2", `${p.name || "제품"} 月 판매계획서`),
    textCell("E4", sales[0].month || "04월"), textCell("G4", sales[1].month || "05월"), textCell("I4", sales[2].month || "06월"),
    textCell("E5", sales[0].item || `본품[${p.capacity || ""}]`), textCell("G5", sales[1].item || `본품[${p.capacity || ""}]`), textCell("I5", sales[2].item || `본품[${p.capacity || ""}]`),
    textCell("B6", p.name || ""),
    numberCell("E6", num(sales[0].qty)), numberCell("G6", num(sales[1].qty)), numberCell("I6", num(sales[2].qty)),
    textCell("K6", sales.map(r => r.memo).filter(Boolean).join(" / "))
  ];
}
function premixCells(p) {
  const batch = Math.max(num(p.premixBatchG), 1);
  const cells = [
    textCell("B2", `□ ${p.name || "제품"} 프리믹스`),
    textCell("B4", `프리믹스 (1) : ${p.name || "제품"}`),
    textCell("C5", `함량 [${batch}g] 기준]`)
  ];
  for (let i = 0; i < 5; i++) {
    const r = (p.premix || [])[i] || {};
    const row = 7 + i;
    cells.push(textCell(`B${row}`, r.name || ""));
    cells.push(numberCell(`C${row}`, num(r.grams)));
    cells.push(formulaCell(`D${row}`, `C${row}/${batch}`, num(r.grams) / batch));
    cells.push(formulaCell(`E${row}`, `C${row}*I${row}`, premixCost(r)));
    cells.push(numberCell(`F${row}`, num(r.priceKg)));
    cells.push(formulaCell(`G${row}`, `F${row}/10`, num(r.priceKg) / 10));
    cells.push(formulaCell(`H${row}`, `G${row}/10`, num(r.priceKg) / 100));
    cells.push(formulaCell(`I${row}`, `H${row}/10`, num(r.priceKg) / 1000));
  }
  cells.push(formulaCell("C12", "SUM(C7:C11)", sum(p.premix, "grams")));
  cells.push(formulaCell("D12", "SUM(D7:D11)", sum(p.premix, "grams") / batch));
  cells.push(formulaCell("E12", "SUM(E7:E11)", (p.premix || []).reduce((a, b) => a + premixCost(b), 0)));
  return cells;
}
function applyCellChanges(xmlText, cells) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  cells.forEach(cell => setSheetCell(doc, cell));
  return new XMLSerializer().serializeToString(doc);
}
function setSheetCell(doc, cell) {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  let c = findCell(doc, cell.ref);
  if (!c) c = createCell(doc, cell.ref);
  const style = c.getAttribute("s");
  while (c.firstChild) c.removeChild(c.firstChild);
  c.setAttribute("r", cell.ref);
  if (style) c.setAttribute("s", style);
  if (cell.kind === "formula") {
    c.removeAttribute("t");
    const f = doc.createElementNS(ns, "f");
    f.textContent = cell.formula || "";
    const v = doc.createElementNS(ns, "v");
    v.textContent = normalizeNumber(cell.value);
    c.appendChild(f);
    c.appendChild(v);
  } else if (cell.kind === "number") {
    c.removeAttribute("t");
    const v = doc.createElementNS(ns, "v");
    v.textContent = normalizeNumber(cell.value);
    c.appendChild(v);
  } else {
    c.setAttribute("t", "inlineStr");
    const is = doc.createElementNS(ns, "is");
    const t = doc.createElementNS(ns, "t");
    t.setAttribute("xml:space", "preserve");
    t.textContent = String(cell.value ?? "");
    is.appendChild(t);
    c.appendChild(is);
  }
}
function normalizeNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return String(Math.round(n * 10000000000) / 10000000000);
}
function findCell(doc, ref) {
  const cells = doc.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "c");
  for (const c of cells) if (c.getAttribute("r") === ref) return c;
  return null;
}
function createCell(doc, ref) {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rowNum = parseInt(ref.replace(/[A-Z]+/i, ""), 10);
  const sheetData = doc.getElementsByTagNameNS(ns, "sheetData")[0];
  let row = null;
  const rows = sheetData.getElementsByTagNameNS(ns, "row");
  for (const r of rows) if (Number(r.getAttribute("r")) === rowNum) row = r;
  if (!row) {
    row = doc.createElementNS(ns, "row");
    row.setAttribute("r", rowNum);
    sheetData.appendChild(row);
  }
  const c = doc.createElementNS(ns, "c");
  c.setAttribute("r", ref);
  const newCol = colIndex(ref);
  const rowCells = row.getElementsByTagNameNS(ns, "c");
  for (const existing of rowCells) {
    if (colIndex(existing.getAttribute("r")) > newCol) {
      row.insertBefore(c, existing);
      return c;
    }
  }
  row.appendChild(c);
  return c;
}
function colIndex(ref) {
  const letters = String(ref).match(/[A-Z]+/i)?.[0].toUpperCase() || "A";
  return letters.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
}
function forceWorkbookRecalc(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const wb = doc.documentElement;
  let calcPr = doc.getElementsByTagNameNS(ns, "calcPr")[0];
  if (!calcPr) {
    calcPr = doc.createElementNS(ns, "calcPr");
    wb.appendChild(calcPr);
  }
  calcPr.setAttribute("calcMode", "auto");
  calcPr.setAttribute("fullCalcOnLoad", "1");
  calcPr.setAttribute("forceFullCalc", "1");
  return new XMLSerializer().serializeToString(doc);
}

// 원본 엑셀 양식의 셀 배치에 가깝게 저장하기 위한 XLSX 템플릿 정의
function xl(value, style = 0) { return { v: value ?? "", s: style }; }
function blankRow(cols) { return Array.from({ length: cols }, () => ""); }
function matrix(rows, cols) { return Array.from({ length: rows }, () => blankRow(cols)); }
function put(rows, r, c, value, style = 0) { if (!rows[r - 1]) rows[r - 1] = blankRow(c); rows[r - 1][c - 1] = xl(value, style); }
function firstN(list, n) { return Array.from({ length: n }, (_, i) => list[i] || {}); }
function statusMark(value, target) { return value === target ? "○" : ""; }

function templatePlanningSheet(p) {
  const conceptParts = [
    p.conceptTitle,
    p.conceptStatement,
    p.targetCustomer ? `\n타깃/급여 대상\n- ${p.targetCustomer}` : "",
    p.productPromise ? `\n제품 약속\n- ${p.productPromise}` : "",
    p.keyPoints?.length ? `\n기획 포인트\n${p.keyPoints.map((k, i) => `${i + 1}. ${k.title || "항목"}: ${k.detail || ""}`).join("\n")}` : "",
    p.nutritionTargets ? `\n영양/설계 목표\n${p.nutritionTargets}` : "",
    p.planningNotes ? `\n기타사항\n${p.planningNotes}` : ""
  ].filter(Boolean).join("\n");
  const rows = [
    [xl("제조사", 4), xl(p.maker || "", 5), "", "", "", ""],
    [xl("브랜드명", 4), xl(currentBrand(p), 5), xl("제품명", 4), xl(p.name || "", 5), xl("용량", 4), xl(p.capacity || "", 5)],
    [xl("제품컨셉", 4), xl(conceptParts, 5), "", "", "", ""],
    blankRow(6),
    [xl("전성분", 4), xl(p.fullIngredients || "", 5), "", "", "", ""]
  ];
  return {
    name: "기획안",
    rows,
    merges: ["B3:F3", "B5:F5"],
    colWidths: [16, 48, 14, 28, 12, 22],
    rowHeights: { 3: 180, 5: 70 }
  };
}

function templateChecklistSheet(p) {
  const summaryMap = new Map();
  (p.checklist || []).forEach(c => {
    const key = `${c.category || ""}||${c.workflow || ""}`;
    if (!summaryMap.has(key)) summaryMap.set(key, { category: c.category || "", workflow: c.workflow || "", ing: 0, done: 0 });
    const item = summaryMap.get(key);
    if (c.status === "진행중") item.ing += 1;
    if (c.status === "진행 완료") item.done += 1;
  });
  const summaries = Array.from(summaryMap.values());
  const bodyRows = Math.max((p.checklist || []).length, summaries.length, 12);
  const rows = matrix(bodyRows + 2, 11);
  put(rows, 1, 2, "신제품 개발 진행사항 체크리스트", 1);
  ["구분", "Work Flow", "Work Flow_상세", "진행중", "진행 완료"].forEach((h, i) => put(rows, 2, i + 2, h, 3));
  ["구분", "Work Flow", "진행중", "진행 완료"].forEach((h, i) => put(rows, 2, i + 8, h, 3));
  (p.checklist || []).forEach((c, i) => {
    const r = i + 3;
    put(rows, r, 2, c.category || "", 5);
    put(rows, r, 3, c.workflow || "", 5);
    put(rows, r, 4, c.detail || "", 5);
    put(rows, r, 5, statusMark(c.status, "진행중"), 10);
    put(rows, r, 6, statusMark(c.status, "진행 완료"), 10);
  });
  summaries.forEach((s, i) => {
    const r = i + 3;
    put(rows, r, 8, s.category, 5);
    put(rows, r, 9, s.workflow, 5);
    put(rows, r, 10, s.ing || "", 10);
    put(rows, r, 11, s.done || "", 10);
  });
  return {
    name: "체크리스트",
    rows,
    merges: ["B1:K1"],
    colWidths: [3, 18, 20, 30, 12, 12, 4, 18, 22, 12, 12],
    rowHeights: { 1: 28 }
  };
}

function templateSpecificationSheet(p) {
  const rows = matrix(45, 29);
  put(rows, 1, 2, " 『 완 제 품  사 양 서 』 ", 1);
  put(rows, 3, 2, "1. 완제품 기본개요", 2);
  put(rows, 5, 2, "구분", 3); put(rows, 5, 7, "내 용", 3); put(rows, 5, 26, "비고", 3);
  const basic = [
    ["품명", p.name || "", ""],
    ["브랜드", currentBrand(p), ""],
    ["ERP CODE", p.erpCode || "", ""],
    ["제품분류", p.category || "", ""],
    ["제품중량(kg)", p.unitWeightG ? num(p.unitWeightG) / 1000 : "", ""],
    ["제품포장", p.packaging || p.capacity || "", ""],
    ["기타사항", p.specNotes || p.planningNotes || "", ""]
  ];
  basic.forEach((b, i) => { const r = i + 6; put(rows, r, 2, b[0], 4); put(rows, r, 7, b[1], 5); put(rows, r, 26, b[2], 5); });
  put(rows, 14, 2, "2. 완제품 기타사항", 2);
  const headers = [[2,"구분"],[7,"제조사"],[10,"ERP CODE"],[13,"사양"],[18,"함량(%)"],[19,"소요량(g)"],[20,"리드타임"],[22,"MOQ"],[24,"입고장소"],[27,"단가(kg/원)"],[28,"제조단가(ea/원)"]];
  headers.forEach(([c, h]) => put(rows, 16, c, h, 3));
  const specItems = [...(p.specRows || [])];
  const packItems = (p.packRows || []).map(r => ({ item: r.item, maker: r.maker, erp: "", spec: r.spec, contentPct: "", qtyG: "", leadTime: "", moq: r.moq, warehouse: r.warehouse, unitPriceKg: "", unitCostEa: num(r.unitCostEa), memo: r.memo }));
  [...specItems, ...packItems].slice(0, 21).forEach((r, i) => {
    const row = i + 17;
    const qty = num(r.qtyG) || (num(p.unitWeightG) && num(r.contentPct) ? num(p.unitWeightG) * num(r.contentPct) / 100 : "");
    const unitCost = r.unitCostEa != null ? num(r.unitCostEa) : (qty ? qty * num(r.unitPriceKg) / 1000 : "");
    put(rows, row, 2, r.item || "", 5);
    put(rows, row, 7, r.maker || "", 5);
    put(rows, row, 10, r.erp || "", 5);
    put(rows, row, 13, r.spec || "", 5);
    put(rows, row, 18, r.contentPct || "", 11);
    put(rows, row, 19, qty, 11);
    put(rows, row, 20, r.leadTime || "", 5);
    put(rows, row, 22, r.moq || "", 5);
    put(rows, row, 24, r.warehouse || "", 5);
    put(rows, row, 27, r.unitPriceKg || "", 6);
    put(rows, row, 28, unitCost, 6);
  });
  const specTotal = p.specRows.reduce((a, r) => {
    const qty = num(r.qtyG) || num(p.unitWeightG) * num(r.contentPct) / 100;
    return a + qty * num(r.unitPriceKg) / 1000;
  }, 0) + p.packRows.reduce((a, r) => a + num(r.unitCostEa), 0);
  put(rows, 38, 2, "소계", 4); put(rows, 38, 28, specTotal, 6);
  put(rows, 42, 2, "3. 제품 관련 사진", 2);
  put(rows, 44, 2, "제품사진_(1)", 3); put(rows, 44, 13, "제품사진(2)_(내용물)", 3);
  put(rows, 45, 2, "미정", 9); put(rows, 45, 13, "미정", 9);
  return {
    name: "서식",
    rows,
    merges: ["B1:AB1", "B3:AB3", "B14:AB14", "B42:AB42", "G5:Y5", "Z5:AB5", "G6:Y6", "G7:Y7", "G8:Y8", "G9:Y9", "G10:Y10", "G11:Y11", "G12:Y12", "B44:L44", "M44:AB44", "B45:L45", "M45:AB45"],
    colWidths: [3, 16, 5, 5, 5, 5, 18, 5, 5, 12, 5, 5, 24, 5, 5, 5, 5, 10, 10, 12, 5, 12, 5, 15, 5, 12, 14, 14, 3],
    rowHeights: { 1: 30, 12: 54, 16: 24, 42: 24, 45: 70 }
  };
}

function templatePriceSheet(p) {
  const total = costTotal(p);
  const results = pricePolicyResults(p);
  const general = p.pricePolicies[0] || {};
  const event = p.pricePolicies[1] || p.pricePolicies[0] || {};
  const genR = results[0] || priceResult(general, total);
  const evtR = results[1] || priceResult(event, total);
  const rows = matrix(20, 12);
  put(rows, 2, 2, `※ ${p.name || "제품"} 가격구조 ※`, 1);
  put(rows, 4, 2, `[${p.name || "제품"}]`, 2);
  const priceHeaders = ["구분", "중량(g)", "원가", "공급가", "정책", "정책공급가", "본사마진액", "본사마진율", "소비자가", "병원마진액", "병원마진율"];
  priceHeaders.forEach((h, i) => put(rows, 5, i + 2, h, 3));
  const policyRow = (row, label, pol, calc) => {
    const values = [label, p.unitWeightG || "", total, num(pol.supplyPrice), pol.policy || "", calc.effectiveSupply, calc.companyProfit, calc.margin / 100, num(pol.retailPrice), calc.hospitalProfit, calc.hospitalMargin / 100];
    values.forEach((v, i) => put(rows, row, i + 2, v, i === 8 || i === 10 ? 7 : (i >= 2 && i !== 4 ? 6 : 5)));
  };
  policyRow(6, general.name || `${p.name || "제품"} 일반정책`, general, genR);
  policyRow(7, event.name || `${p.name || "제품"} 행사정책`, event, evtR);
  put(rows, 10, 2, "[ 원가구조 ]", 2);
  ["구분", "중량(g)", "OEM", "자사제공원료", "내피 파우치", "외피 파우치", "아웃박스", "합계", "합계(vat 포함)"].forEach((h, i) => put(rows, 11, i + 2, h, 3));
  const getCost = (name) => (p.costRows || []).filter(r => (r.name || "").includes(name)).reduce((a, r) => a + num(r.amount), 0);
  const costVals = [p.name || "제품", p.unitWeightG || "", getCost("OEM") || getCost("제조"), getCost("자사"), getCost("내피") || getCost("포장"), getCost("외피") || getCost("단상자"), getCost("아웃"), total, total * 1.1];
  costVals.forEach((v, i) => put(rows, 12, i + 2, v, i >= 2 ? 6 : 5));
  put(rows, 14, 2, "[ 일반정책 가격구조 ]", 2);
  priceHeaders.forEach((h, i) => put(rows, 15, i + 2, h, 3));
  policyRow(16, p.name || "제품", general, genR);
  put(rows, 18, 2, "[ 행사정책 가격구조 ]", 2);
  priceHeaders.forEach((h, i) => put(rows, 19, i + 2, h, 3));
  policyRow(20, p.name || "제품", event, evtR);
  return { name: "Sheet1", rows, merges: ["B2:L2", "B4:L4", "B10:L10", "B14:L14", "B18:L18"], colWidths: [3, 24, 10, 12, 12, 12, 14, 14, 12, 12, 14, 12] };
}

function templateSalesSheet(p) {
  const sales = firstN(p.salesPlan || [], 3);
  const rows = matrix(12 + Math.max(0, (p.salesPlan || []).length - 3), 11);
  put(rows, 2, 2, `${p.name || "제품"} 月 판매계획서`, 1);
  put(rows, 4, 5, sales[0].month || "04월", 3); put(rows, 4, 7, sales[1].month || "05월", 3); put(rows, 4, 9, sales[2].month || "06월", 3); put(rows, 4, 11, "[ 단위 : ea ]", 3);
  put(rows, 5, 2, "제품명", 3); put(rows, 5, 5, sales[0].item || `본품[${p.capacity || ""}]`, 3); put(rows, 5, 7, sales[1].item || `본품[${p.capacity || ""}]`, 3); put(rows, 5, 9, sales[2].item || `본품[${p.capacity || ""}]`, 3); put(rows, 5, 11, "비고", 3);
  put(rows, 6, 2, p.name || "", 5); put(rows, 6, 5, num(sales[0].qty), 6); put(rows, 6, 7, num(sales[1].qty), 6); put(rows, 6, 9, num(sales[2].qty), 6); put(rows, 6, 11, sales.map(r => r.memo).filter(Boolean).join(" / "), 5);
  put(rows, 8, 2, "** 런칭 예정 및 초도 판매계획을 입력하세요 **", 8);
  put(rows, 9, 2, "** 과재고 시 추가 발주 없이 다음달로 이월하여 판매 진행 **", 8);
  put(rows, 10, 2, "** 런칭 후 약 2주간 판매현황 지속 모니터링 필요 **", 8);
  if ((p.salesPlan || []).length > 3) {
    put(rows, 12, 2, "추가 월 상세", 2);
    ["월", "제품/규격", "단위", "수량", "비고"].forEach((h, i) => put(rows, 13, i + 2, h, 3));
    (p.salesPlan || []).slice(3).forEach((r, i) => {
      const row = i + 14;
      [r.month, r.item, r.unit, r.qty, r.memo].forEach((v, c) => put(rows, row, c + 2, v, c === 3 ? 6 : 5));
    });
  }
  return { name: "Sheet1", rows, merges: ["B2:K2", "B8:K8", "B9:K9", "B10:K10"], colWidths: [3, 18, 5, 5, 18, 5, 18, 5, 18, 5, 24], rowHeights: { 2: 30, 8: 24, 9: 24, 10: 24 } };
}

function templatePremixSheet(p) {
  const batch = Math.max(num(p.premixBatchG), 1);
  const itemRows = Math.max((p.premix || []).length, 5);
  const rows = matrix(itemRows + 7, 9);
  put(rows, 2, 2, `□ ${p.name || "제품"} 프리믹스`, 1);
  put(rows, 4, 2, `프리믹스 (1) : ${p.name || "제품"}`, 2);
  put(rows, 5, 2, "원료명", 3); put(rows, 5, 3, `함량 [${batch}g] 기준`, 3); put(rows, 5, 5, "소계 (원)", 3);
  ["g", "%", "", "1KG", "100G", "10G", "1G"].forEach((h, i) => put(rows, 6, i + 3, h, 3));
  (p.premix || []).forEach((r, i) => {
    const row = i + 7;
    put(rows, row, 2, r.name || "", 5);
    put(rows, row, 3, num(r.grams), 11);
    put(rows, row, 4, num(r.grams) / batch, 7);
    put(rows, row, 5, premixCost(r), 6);
    put(rows, row, 6, num(r.priceKg), 6);
    put(rows, row, 7, num(r.priceKg) / 10, 6);
    put(rows, row, 8, num(r.priceKg) / 100, 6);
    put(rows, row, 9, num(r.priceKg) / 1000, 6);
  });
  const totalRow = itemRows + 7;
  put(rows, totalRow, 2, "합계", 4);
  put(rows, totalRow, 3, sum(p.premix, "grams"), 11);
  put(rows, totalRow, 4, sum(p.premix, "grams") / batch, 7);
  put(rows, totalRow, 5, p.premix.reduce((a, b) => a + premixCost(b), 0), 6);
  return { name: "Sheet1", rows, merges: ["B2:I2", "B4:I4", "C5:D5"], colWidths: [3, 24, 14, 12, 14, 12, 12, 12, 12], rowHeights: { 2: 28, 4: 24 } };
}

function safeName(name) { return String(name || "제품").replace(/[\\/:*?"<>|]/g, "_").slice(0, 40); }
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
function makeXlsx(sheets) {
  const sanitizedSheets = sheets.map((s, i) => ({
    ...s,
    name: sanitizeSheetName(s.name || `Sheet${i + 1}`, i),
    rows: s.rows || [],
    merges: s.merges || [],
    colWidths: s.colWidths || [],
    rowHeights: s.rowHeights || {}
  }));
  const files = [];
  files.push({ path: "[Content_Types].xml", data: textBytes(contentTypesXml(sanitizedSheets.length)) });
  files.push({ path: "_rels/.rels", data: textBytes(rootRelsXml()) });
  files.push({ path: "xl/workbook.xml", data: textBytes(workbookXml(sanitizedSheets)) });
  files.push({ path: "xl/_rels/workbook.xml.rels", data: textBytes(workbookRelsXml(sanitizedSheets.length)) });
  files.push({ path: "xl/styles.xml", data: textBytes(stylesXml()) });
  sanitizedSheets.forEach((sheet, idx) => files.push({ path: `xl/worksheets/sheet${idx + 1}.xml`, data: textBytes(sheetXml(sheet)) }));
  return makeZip(files, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
function textBytes(text) { return new TextEncoder().encode(text); }
function sanitizeSheetName(name, idx) {
  const cleaned = String(name).replace(/[\\/\?\*\[\]:]/g, " ").trim().slice(0, 31) || `Sheet${idx + 1}`;
  return cleaned;
}
function contentTypesXml(count) {
  const overrides = Array.from({ length: count }, (_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${overrides}
</Types>`;
}
function rootRelsXml() { return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`; }
function workbookXml(sheets) {
  const sheetTags = sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr date1904="false"/><sheets>${sheetTags}</sheets><calcPr calcId="124519" fullCalcOnLoad="1"/></workbook>`;
}
function workbookRelsXml(count) {
  const rels = Array.from({ length: count }, (_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}<Relationship Id="rId${count + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
}
function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="#,##0.0"/></numFmts>
<fonts count="4">
<font><sz val="10"/><name val="Arial"/></font>
<font><b/><sz val="10"/><name val="Arial"/></font>
<font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
<font><i/><sz val="10"/><name val="Arial"/></font>
</fonts>
<fills count="6">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFD9EAF7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}
function sheetXml(sheet) {
  const rows = sheet.rows || [];
  const maxCols = Math.max(rows.reduce((m, r) => Math.max(m, r.length), 1), sheet.colWidths?.length || 1);
  const dim = `A1:${colName(maxCols)}${Math.max(rows.length, 1)}`;
  const data = rows.map((row, rIdx) => {
    const rowNo = rIdx + 1;
    const height = sheet.rowHeights?.[rowNo];
    const attrs = height ? ` r="${rowNo}" ht="${height}" customHeight="1"` : ` r="${rowNo}"`;
    const cells = row.map((value, cIdx) => cellXml(value, rowNo, cIdx + 1)).join("");
    return `<row${attrs}>${cells}</row>`;
  }).join("");
  const cols = Array.from({ length: maxCols }, (_, i) => {
    const width = sheet.colWidths?.[i] || 14;
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  }).join("");
  const merges = sheet.merges?.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map(ref => `<mergeCell ref="${xml(ref)}"/>`).join("")}</mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="${dim}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData>${merges}</worksheet>`;
}
function cellXml(cell, row, col) {
  let value = cell;
  let style = 0;
  let formula = null;
  if (cell && typeof cell === "object" && !Array.isArray(cell)) {
    value = Object.prototype.hasOwnProperty.call(cell, "v") ? cell.v : "";
    style = Number(cell.s) || 0;
    formula = cell.f || null;
  }
  if ((value === null || value === undefined || value === "") && !style && !formula) return "";
  const ref = `${colName(col)}${row}`;
  const sAttr = style ? ` s="${style}"` : "";
  if (formula) return `<c r="${ref}"${sAttr}><f>${xml(String(formula).replace(/^=/, ""))}</f></c>`;
  if (typeof value === "string" && value.startsWith("=")) return `<c r="${ref}"${sAttr}><f>${xml(value.slice(1))}</f></c>`;
  if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"${sAttr}><v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${ref}" t="b"${sAttr}><v>${value ? 1 : 0}</v></c>`;
  if (value === null || value === undefined || value === "") return `<c r="${ref}"${sAttr}/>`;
  return `<c r="${ref}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${xml(String(value))}</t></is></c>`;
}

function colName(n) {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function xml(value) { return String(value ?? "").replace(/[&<>\"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m])); }

function makeZip(files, mime = "application/zip") {
  const chunks = [];
  const records = [];
  let offset = 0;
  for (const file of files) {
    const name = textBytes(file.path);
    const data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const v = new DataView(local.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x0800, true);
    v.setUint16(8, 0, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, 0, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, name.length, true);
    v.setUint16(28, 0, true);
    local.set(name, 30);
    chunks.push(local, data);
    records.push({ name, crc, size: data.length, offset });
    offset += local.length + data.length;
  }
  const centralStart = offset;
  for (const r of records) {
    const central = new Uint8Array(46 + r.name.length);
    const v = new DataView(central.buffer);
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 20, true);
    v.setUint16(8, 0x0800, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, 0, true);
    v.setUint16(14, 0, true);
    v.setUint32(16, r.crc, true);
    v.setUint32(20, r.size, true);
    v.setUint32(24, r.size, true);
    v.setUint16(28, r.name.length, true);
    v.setUint16(30, 0, true);
    v.setUint16(32, 0, true);
    v.setUint16(34, 0, true);
    v.setUint16(36, 0, true);
    v.setUint32(38, 0, true);
    v.setUint32(42, r.offset, true);
    central.set(r.name, 46);
    chunks.push(central);
    offset += central.length;
  }
  const centralSize = offset - centralStart;
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(4, 0, true);
  v.setUint16(6, 0, true);
  v.setUint16(8, records.length, true);
  v.setUint16(10, records.length, true);
  v.setUint32(12, centralSize, true);
  v.setUint32(16, centralStart, true);
  v.setUint16(20, 0, true);
  chunks.push(end);
  return new Blob(chunks, { type: mime });
}
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = $("#installBtn");
  btn.hidden = false;
  btn.onclick = async () => {
    btn.hidden = true;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  };
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.warn));
}

attachEvents();
renderAll();
