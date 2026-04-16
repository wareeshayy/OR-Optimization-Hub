/**
 * Main UI Controller for Knapsack Problem
 * Supports: 0/1, Bounded, and Unbounded Knapsack with Constraints
 */

document.addEventListener("DOMContentLoaded", () => {
  // DOM Elements
  const els = {
    // Header
    pageTitle: document.getElementById("page-title"),
    pageSubtitle: document.getElementById("page-subtitle"),

    // Tabs
    tabBtns: document.querySelectorAll(".tab-btn"),

    // Input elements
    capacityInput: document.getElementById("capacity-input"),
    itemsTbody: document.getElementById("items-tbody"),
    addItemBtn: document.getElementById("add-item-btn"),
    removeItemBtn: document.getElementById("remove-item-btn"),
    generateBtn: document.getElementById("generate-btn"),
    clearBtn: document.getElementById("clear-btn"),
    solveBtn: document.getElementById("solve-btn"),

    // Quantity columns
    qtyColumns: document.querySelectorAll(".qty-column"),

    // Constraints
    constraintsSection: document.getElementById("constraints-section"),
    constraintsToggle: document.getElementById("constraints-toggle"),
    constraintsContent: document.getElementById("constraints-content"),
    enablePriority: document.getElementById("enable-priority"),
    priorityInputs: document.getElementById("priority-inputs"),
    priorityItemsContainer: document.getElementById("priority-items-container"),
    enableMaxQty: document.getElementById("enable-max-qty"),
    maxQtyInputs: document.getElementById("max-qty-inputs"),
    maxQtyItemsContainer: document.getElementById("max-qty-items-container"),
    maxQtyConstraint: document.getElementById("max-qty-constraint"),
    enableRequired: document.getElementById("enable-required"),
    requiredInputs: document.getElementById("required-inputs"),
    requiredItemsContainer: document.getElementById("required-items-container"),
    enableExcluded: document.getElementById("enable-excluded"),
    excludedInputs: document.getElementById("excluded-inputs"),
    excludedItemsContainer: document.getElementById("excluded-items-container"),
    enableGroups: document.getElementById("enable-groups"),
    groupsInputs: document.getElementById("groups-inputs"),
    groupsContainer: document.getElementById("groups-container"),
    addGroupBtn: document.getElementById("add-group-btn"),

    // Algorithm explanation
    algoTitle: document.getElementById("algo-title"),
    algoDescription: document.getElementById("algo-description"),
    formulaBox: document.getElementById("formula-box"),
    complexityDescription: document.getElementById("complexity-description"),

    // Visualization
    visualizationSection: document.getElementById("visualization-section"),
    problemSummaryContent: document.getElementById("problem-summary-content"),
    stepTitle: document.getElementById("step-title"),
    stepDescription: document.getElementById("step-description"),
    dpTableContent: document.getElementById("dp-table-content"),
    calculationBox: document.getElementById("calculation-box"),
    calculationContent: document.getElementById("calculation-content"),
    backtrackSection: document.getElementById("backtrack-section"),
    backtrackContent: document.getElementById("backtrack-content"),
    solutionContainer: document.getElementById("solution-container"),
    solutionDetails: document.getElementById("solution-details"),
    prevStepBtn: document.getElementById("prev-step-btn"),
    nextStepBtn: document.getElementById("next-step-btn"),
    stepIndicator: document.getElementById("step-indicator"),
    autoSolveBtn: document.getElementById("auto-solve-btn"),
    skipToEndBtn: document.getElementById("skip-to-end-btn"),
  };

  let solver = null;
  let currentStep = 0;
  let autoSolveInterval = null;
  let itemCount = 4;
  let knapsackType = "zero-one";
  let constraintsExpanded = false;
  let groupCount = 0;

  // Initialize
  init();

  function init() {
    // Event Listeners - Tabs
    els.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.type));
    });

    // Event Listeners - Items
    els.addItemBtn.addEventListener("click", addItem);
    els.removeItemBtn.addEventListener("click", removeItem);
    els.generateBtn.addEventListener("click", generateRandom);
    els.clearBtn.addEventListener("click", clearInputs);
    els.solveBtn.addEventListener("click", solve);

    // Event Listeners - Navigation
    els.prevStepBtn.addEventListener("click", () => navigateStep(-1));
    els.nextStepBtn.addEventListener("click", () => navigateStep(1));
    els.autoSolveBtn.addEventListener("click", toggleAutoSolve);
    els.skipToEndBtn.addEventListener("click", skipToEnd);

    // Event Listeners - Constraints
    els.constraintsToggle.addEventListener("click", toggleConstraints);
    els.enablePriority.addEventListener("change", () => {
      els.priorityInputs.classList.toggle("hidden", !els.enablePriority.checked);
      if (els.enablePriority.checked) updatePriorityInputs();
    });
    els.enableMaxQty.addEventListener("change", () => {
      els.maxQtyInputs.classList.toggle("hidden", !els.enableMaxQty.checked);
      if (els.enableMaxQty.checked) updateMaxQtyInputs();
    });
    els.enableRequired.addEventListener("change", () => {
      els.requiredInputs.classList.toggle("hidden", !els.enableRequired.checked);
      if (els.enableRequired.checked) updateRequiredInputs();
    });
    els.enableExcluded.addEventListener("change", () => {
      els.excludedInputs.classList.toggle("hidden", !els.enableExcluded.checked);
      if (els.enableExcluded.checked) updateExcludedInputs();
    });
    els.enableGroups.addEventListener("change", () => {
      els.groupsInputs.classList.toggle("hidden", !els.enableGroups.checked);
    });
    els.addGroupBtn.addEventListener("click", addGroup);

    // Watch for item changes
    els.itemsTbody.addEventListener("input", updateConstraintInputs);

    // Initial constraint visibility based on type
    updateUIForType(knapsackType);
  }

  // ============================================================================
  // TAB SWITCHING
  // ============================================================================
  function switchTab(type) {
    knapsackType = type;

    // Update active tab
    els.tabBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.type === type);
    });

    // Update UI for type
    updateUIForType(type);

    // Update algorithm explanation
    updateAlgorithmExplanation(type);

    // Hide visualization when switching
    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  function updateUIForType(type) {
    // Show/hide quantity column for bounded
    const showQty = type === "bounded";
    document.querySelectorAll(".qty-column").forEach((col) => {
      col.classList.toggle("hidden", !showQty);
    });

    // Show/hide max qty constraint (only relevant for unbounded and 0/1)
    els.maxQtyConstraint.classList.toggle("hidden", type === "bounded");

    // Update title
    const titles = {
      "zero-one": '<span class="highlight">0/1 Knapsack</span> Problem',
      bounded: '<span class="highlight">Bounded Knapsack</span> Problem',
      unbounded: '<span class="highlight">Unbounded Knapsack</span> Problem',
    };
    els.pageTitle.innerHTML = titles[type] || titles["zero-one"];

    const subtitles = {
      "zero-one": "Each item can be selected at most once",
      bounded: "Each item has a maximum quantity limit",
      unbounded: "Items can be selected unlimited times",
    };
    els.pageSubtitle.textContent = subtitles[type] || subtitles["zero-one"];
  }

  function updateAlgorithmExplanation(type) {
    const explanations = {
      "zero-one": {
        title: "0/1 Knapsack Problem",
        description:
          'Given <strong>n</strong> items with weights and values, determine which items to include in a knapsack of capacity <strong>W</strong> to maximize total value. Each item can be selected <strong>at most once</strong>.',
        formula: `
          <p><strong>K[i, w] = </strong></p>
          <ul style="list-style: none; padding-left: 1rem">
            <li>• <code>0</code> if i = 0 or w = 0</li>
            <li>• <code>K[i-1, w]</code> if w<sub>i</sub> &gt; w (item too heavy)</li>
            <li>• <code>max(K[i-1, w], v<sub>i</sub> + K[i-1, w - w<sub>i</sub>])</code> otherwise</li>
          </ul>
        `,
        complexity:
          "<strong>O(n × W)</strong> where n is the number of items and W is the knapsack capacity. This is a pseudo-polynomial time algorithm.",
      },
      bounded: {
        title: "Bounded Knapsack Problem",
        description:
          'Given <strong>n</strong> items with weights, values, and <strong>quantity limits q<sub>i</sub></strong>, determine how many of each item to include. Each item i can be selected <strong>at most q<sub>i</sub> times</strong>.',
        formula: `
          <p><strong>K[i, w] = </strong></p>
          <ul style="list-style: none; padding-left: 1rem">
            <li>• <code>0</code> if i = 0 or w = 0</li>
            <li>• max over k ∈ [0, min(q<sub>i</sub>, w/w<sub>i</sub>)] of:</li>
            <li style="padding-left: 1rem"><code>k × v<sub>i</sub> + K[i-1, w - k × w<sub>i</sub>]</code></li>
          </ul>
        `,
        complexity:
          "<strong>O(n × W × Q)</strong> where Q is the maximum quantity. Can be optimized using binary representation.",
      },
      unbounded: {
        title: "Unbounded Knapsack Problem",
        description:
          'Given <strong>n</strong> items with weights and values, determine how many of each item to include. Each item can be selected <strong>unlimited times</strong>.',
        formula: `
          <p><strong>dp[w] = </strong></p>
          <ul style="list-style: none; padding-left: 1rem">
            <li>• <code>0</code> if w = 0</li>
            <li>• For each capacity w from 1 to W:</li>
            <li style="padding-left: 1rem"><code>dp[w] = max(dp[w], v<sub>i</sub> + dp[w - w<sub>i</sub>])</code> for all items i where w<sub>i</sub> ≤ w</li>
          </ul>
        `,
        complexity:
          "<strong>O(n × W)</strong> using a 1D DP array. More efficient than bounded as we don't need to track item counts.",
      },
    };

    const exp = explanations[type] || explanations["zero-one"];
    els.algoTitle.textContent = exp.title;
    els.algoDescription.innerHTML = exp.description;
    els.formulaBox.innerHTML = exp.formula;
    els.complexityDescription.innerHTML = exp.complexity;
  }

  // ============================================================================
  // CONSTRAINTS
  // ============================================================================
  function toggleConstraints() {
    constraintsExpanded = !constraintsExpanded;
    els.constraintsSection.classList.toggle("expanded", constraintsExpanded);
    els.constraintsToggle.querySelector(".collapse-icon").textContent =
      constraintsExpanded ? "▲" : "▼";
  }

  function updateConstraintInputs() {
    if (els.enablePriority.checked) updatePriorityInputs();
    if (els.enableMaxQty.checked) updateMaxQtyInputs();
    if (els.enableRequired.checked) updateRequiredInputs();
    if (els.enableExcluded.checked) updateExcludedInputs();
  }

  function updatePriorityInputs() {
    const rows = els.itemsTbody.querySelectorAll("tr");
    let html = '<div class="priority-grid">';
    rows.forEach((row, i) => {
      const itemNum = i + 1;
      html += `
        <div class="priority-item">
          <label>Item ${itemNum}:</label>
          <input type="number" class="priority-value" data-item="${itemNum}" value="5" min="1" max="10" />
        </div>
      `;
    });
    html += "</div>";
    els.priorityItemsContainer.innerHTML = html;
  }

  function updateMaxQtyInputs() {
    const rows = els.itemsTbody.querySelectorAll("tr");
    let html = '<div class="max-qty-grid">';
    rows.forEach((row, i) => {
      const itemNum = i + 1;
      html += `
        <div class="max-qty-item">
          <label>Item ${itemNum} max:</label>
          <input type="number" class="max-qty-value" data-item="${itemNum}" value="10" min="0" />
        </div>
      `;
    });
    html += "</div>";
    els.maxQtyItemsContainer.innerHTML = html;
  }

  function updateRequiredInputs() {
    const rows = els.itemsTbody.querySelectorAll("tr");
    let html = "";
    rows.forEach((row, i) => {
      const itemNum = i + 1;
      html += `
        <label class="item-checkbox">
          <input type="checkbox" class="required-item" data-item="${itemNum}" />
          <span>Item ${itemNum}</span>
        </label>
      `;
    });
    els.requiredItemsContainer.innerHTML = html;
  }

  function updateExcludedInputs() {
    const rows = els.itemsTbody.querySelectorAll("tr");
    let html = "";
    rows.forEach((row, i) => {
      const itemNum = i + 1;
      html += `
        <label class="item-checkbox">
          <input type="checkbox" class="excluded-item" data-item="${itemNum}" />
          <span>Item ${itemNum}</span>
        </label>
      `;
    });
    els.excludedItemsContainer.innerHTML = html;
  }

  function addGroup() {
    groupCount++;
    const rows = els.itemsTbody.querySelectorAll("tr");
    let itemsHtml = "";
    rows.forEach((row, i) => {
      const itemNum = i + 1;
      itemsHtml += `
        <label class="item-checkbox">
          <input type="checkbox" class="group-item-${groupCount}" data-item="${itemNum}" />
          <span>Item ${itemNum}</span>
        </label>
      `;
    });

    const groupHtml = `
      <div class="group-entry" id="group-${groupCount}">
        <div class="group-header">
          <span>Group ${groupCount}</span>
          <button class="btn small danger" onclick="removeGroup(${groupCount})">×</button>
        </div>
        <div class="group-items">${itemsHtml}</div>
        <div class="group-limit">
          <label>Max from this group:</label>
          <input type="number" class="group-max" data-group="${groupCount}" value="1" min="0" />
        </div>
      </div>
    `;
    els.groupsContainer.insertAdjacentHTML("beforeend", groupHtml);
  }

  window.removeGroup = function (groupId) {
    const groupEl = document.getElementById(`group-${groupId}`);
    if (groupEl) groupEl.remove();
  };

  function getConstraints() {
    const constraints = {};

    // Priority
    if (els.enablePriority.checked) {
      const priorityInputs = document.querySelectorAll(".priority-value");
      constraints.priority = [];
      priorityInputs.forEach((input) => {
        constraints.priority.push(parseInt(input.value) || 5);
      });
    }

    // Max Quantity
    if (els.enableMaxQty.checked) {
      constraints.maxQty = {};
      const maxQtyInputs = document.querySelectorAll(".max-qty-value");
      maxQtyInputs.forEach((input) => {
        const itemNum = parseInt(input.dataset.item);
        const maxQty = parseInt(input.value);
        if (maxQty < 10) {
          // Only add if it's a real constraint
          constraints.maxQty[itemNum] = maxQty;
        }
      });
    }

    // Required items
    if (els.enableRequired.checked) {
      constraints.required = [];
      const requiredInputs = document.querySelectorAll(".required-item:checked");
      requiredInputs.forEach((input) => {
        constraints.required.push(parseInt(input.dataset.item));
      });
    }

    // Excluded items
    if (els.enableExcluded.checked) {
      constraints.excluded = [];
      const excludedInputs = document.querySelectorAll(".excluded-item:checked");
      excludedInputs.forEach((input) => {
        constraints.excluded.push(parseInt(input.dataset.item));
      });
    }

    // Groups
    if (els.enableGroups.checked) {
      constraints.groups = [];
      const groupEntries = document.querySelectorAll(".group-entry");
      groupEntries.forEach((entry) => {
        const groupId = entry.id.replace("group-", "");
        const items = [];
        const checkboxes = entry.querySelectorAll(`.group-item-${groupId}:checked`);
        checkboxes.forEach((cb) => items.push(parseInt(cb.dataset.item)));
        const maxFromGroup =
          parseInt(entry.querySelector(".group-max").value) || 1;
        if (items.length > 0) {
          constraints.groups.push({ items, maxFromGroup });
        }
      });
    }

    return constraints;
  }

  // ============================================================================
  // ITEM MANAGEMENT
  // ============================================================================
  function addItem() {
    itemCount++;
    const row = document.createElement("tr");
    row.dataset.item = itemCount;
    row.innerHTML = `
      <td class="item-label">Item ${itemCount}</td>
      <td><input type="number" class="weight-input" value="1" min="1" /></td>
      <td><input type="number" class="value-input" value="1" min="1" /></td>
      <td class="qty-column ${knapsackType !== "bounded" ? "hidden" : ""}">
        <input type="number" class="qty-input" value="2" min="1" />
      </td>
    `;
    els.itemsTbody.appendChild(row);
    updateConstraintInputs();
  }

  function removeItem() {
    const rows = els.itemsTbody.querySelectorAll("tr");
    if (rows.length > 1) {
      els.itemsTbody.removeChild(rows[rows.length - 1]);
      itemCount--;
      updateConstraintInputs();
    }
  }

  function generateRandom() {
    const numItems = Math.floor(Math.random() * 3) + 3; // 3-5 items
    const problem = KnapsackSolver.generateRandom(numItems, 6, 6, 12);

    // Clear existing items
    els.itemsTbody.innerHTML = "";
    itemCount = 0;

    // Add items
    problem.weights.forEach((w, i) => {
      itemCount = i + 1;
      const row = document.createElement("tr");
      row.dataset.item = itemCount;
      row.innerHTML = `
        <td class="item-label">Item ${itemCount}</td>
        <td><input type="number" class="weight-input" value="${w}" min="1" /></td>
        <td><input type="number" class="value-input" value="${problem.values[i]}" min="1" /></td>
        <td class="qty-column ${knapsackType !== "bounded" ? "hidden" : ""}">
          <input type="number" class="qty-input" value="${problem.quantities[i]}" min="1" />
        </td>
      `;
      els.itemsTbody.appendChild(row);
    });

    // Set capacity
    els.capacityInput.value = problem.capacity;
    updateConstraintInputs();
  }

  function clearInputs() {
    els.capacityInput.value = 8;
    els.itemsTbody.innerHTML = "";
    itemCount = 0;

    // Add default 4 items
    for (let i = 1; i <= 4; i++) {
      itemCount = i;
      const row = document.createElement("tr");
      row.dataset.item = i;
      row.innerHTML = `
        <td class="item-label">Item ${i}</td>
        <td><input type="number" class="weight-input" value="${i + 1}" min="1" /></td>
        <td><input type="number" class="value-input" value="${i + 1}" min="1" /></td>
        <td class="qty-column ${knapsackType !== "bounded" ? "hidden" : ""}">
          <input type="number" class="qty-input" value="2" min="1" />
        </td>
      `;
      els.itemsTbody.appendChild(row);
    }

    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
    updateConstraintInputs();
  }

  function getProblemData() {
    const capacity = parseInt(els.capacityInput.value) || 0;
    const weights = [];
    const values = [];
    const quantities = [];

    const rows = els.itemsTbody.querySelectorAll("tr");
    rows.forEach((row) => {
      const w = parseInt(row.querySelector(".weight-input").value) || 0;
      const v = parseInt(row.querySelector(".value-input").value) || 0;
      const q = parseInt(row.querySelector(".qty-input")?.value) || 2;
      weights.push(w);
      values.push(v);
      quantities.push(q);
    });

    return { weights, values, quantities, capacity };
  }

  // ============================================================================
  // SOLVE
  // ============================================================================
  function solve() {
    stopAutoSolve();

    const { weights, values, quantities, capacity } = getProblemData();
    const constraints = getConstraints();

    if (weights.length === 0 || capacity <= 0) {
      alert("Please enter valid items and capacity.");
      return;
    }

    // Validate constraints
    if (constraints.required && constraints.excluded) {
      const overlap = constraints.required.filter((x) =>
        constraints.excluded.includes(x)
      );
      if (overlap.length > 0) {
        alert(
          `Error: Item(s) ${overlap.join(
            ", "
          )} cannot be both required AND excluded.`
        );
        return;
      }
    }

    // Select appropriate solver
    const options = { constraints };

    switch (knapsackType) {
      case "bounded":
        solver = new BoundedKnapsackSolver(
          weights,
          values,
          quantities,
          capacity,
          options
        );
        break;
      case "unbounded":
        solver = new UnboundedKnapsackSolver(weights, values, capacity, options);
        break;
      default:
        solver = new KnapsackSolver(weights, values, capacity, options);
    }

    const result = solver.solve();

    if (result.error) {
      alert(`Error: ${result.error}`);
      return;
    }

    currentStep = 0;

    // Show visualization
    els.visualizationSection.classList.remove("hidden");
    els.visualizationSection.scrollIntoView({ behavior: "smooth" });

    // Render problem summary
    renderProblemSummary(weights, values, quantities, capacity, constraints);

    // Render first step
    renderStep(currentStep);
    updateStepIndicator();
  }

  // ============================================================================
  // VISUALIZATION
  // ============================================================================
  function renderProblemSummary(weights, values, quantities, capacity, constraints) {
    let html = `
      <div class="summary-item">
        <span class="label">Type</span>
        <span class="value type-badge">${knapsackType === "zero-one"
        ? "0/1"
        : knapsackType === "bounded"
          ? "Bounded"
          : "Unbounded"
      }</span>
      </div>
      <div class="summary-item">
        <span class="label">Capacity (W)</span>
        <span class="value">${capacity}</span>
      </div>
      <div class="summary-item">
        <span class="label">Items (n)</span>
        <span class="value">${weights.length}</span>
      </div>
      <div class="items-summary">
    `;

    weights.forEach((w, i) => {
      const qtyPart =
        knapsackType === "bounded" ? `, q=${quantities[i]}` : "";
      html += `
        <div class="item-badge">
          <strong>Item ${i + 1}:</strong> w=${w}, v=${values[i]}${qtyPart}
        </div>
      `;
    });

    html += "</div>";

    // Show active constraints
    if (Object.keys(constraints).length > 0) {
      html += '<div class="constraints-summary"><strong>Constraints:</strong> ';
      const parts = [];
      if (constraints.required?.length > 0) {
        parts.push(`Required: [${constraints.required.join(", ")}]`);
      }
      if (constraints.excluded?.length > 0) {
        parts.push(`Excluded: [${constraints.excluded.join(", ")}]`);
      }
      if (constraints.priority) {
        parts.push("Priority enabled");
      }
      if (Object.keys(constraints.maxQty || {}).length > 0) {
        parts.push(
          `Max qty: ${Object.entries(constraints.maxQty)
            .map(([k, v]) => `Item ${k}≤${v}`)
            .join(", ")}`
        );
      }
      if (constraints.groups?.length > 0) {
        parts.push(`${constraints.groups.length} group limit(s)`);
      }
      html += parts.join("; ") + "</div>";
    }

    els.problemSummaryContent.innerHTML = html;
  }

  function renderStep(stepIndex) {
    if (!solver || stepIndex < 0 || stepIndex >= solver.steps.length) return;

    const step = solver.steps[stepIndex];

    // Update step explanation
    els.stepTitle.textContent = step.title;
    els.stepDescription.innerHTML = step.description;

    // Render DP table
    renderDPTable(step);

    // Render calculation box if applicable
    renderCalculation(step);

    // Handle backtrack and solution
    if (step.type === "backtrack_start" || step.type === "backtrack") {
      els.backtrackSection.classList.remove("hidden");
      renderBacktrackStep(step);
    } else if (step.type !== "solution") {
      els.backtrackSection.classList.add("hidden");
    }

    // Show solution at the end
    if (step.type === "solution") {
      els.solutionContainer.classList.remove("hidden");
      renderSolution(step.solution);
    } else {
      els.solutionContainer.classList.add("hidden");
    }

    updateNavigationButtons();
  }

  function renderDPTable(step) {
    const dp = step.dpSnapshot;

    // Handle unbounded (1D array)
    if (knapsackType === "unbounded" && dp.length === 1) {
      renderUnboundedDPTable(step);
      return;
    }

    const n = solver.n;
    const W = solver.capacity;

    let html = '<table class="dp-table">';

    // Header row (capacities)
    html += "<thead><tr>";
    html += '<th class="corner">i \\ w</th>';
    for (let w = 0; w <= W; w++) {
      html += `<th class="weight-header">${w}</th>`;
    }
    html += "</tr></thead>";

    // Data rows
    html += "<tbody>";
    for (let i = 0; i <= n; i++) {
      const isCurrentRow = step.currentCell && step.currentCell.row === i;
      html += `<tr class="${isCurrentRow ? "current-row" : ""}">`;

      // Row header (item)
      if (i === 0) {
        html += '<th class="item-header">0 (none)</th>';
      } else {
        const qtyPart =
          knapsackType === "bounded" ? `, q=${solver.quantities[i - 1]}` : "";
        html += `<th class="item-header">${i} (w=${solver.weights[i - 1]}, v=${solver.values[i - 1]
          }${qtyPart})</th>`;
      }

      // Cells
      for (let w = 0; w <= W; w++) {
        let cellClass = "";

        if (
          step.currentCell &&
          step.currentCell.row === i &&
          step.currentCell.col === w
        ) {
          cellClass = "current-cell";
        } else if (
          step.comparingCells &&
          step.comparingCells.some((c) => c.row === i && c.col === w)
        ) {
          cellClass = "comparing-cell";
        } else if (
          step.backtrackCells &&
          step.backtrackCells.some((c) => c.row === i && c.col === w)
        ) {
          cellClass = "backtrack-cell";
        } else if (dp[i][w] > 0 || i === 0 || w === 0) {
          cellClass = "filled";
        }

        if (step.type === "optimal" && i === n && w === W) {
          cellClass = "optimal-cell";
        }

        html += `<td class="${cellClass}">${dp[i][w]}</td>`;
      }

      html += "</tr>";
    }
    html += "</tbody></table>";

    // Add legend
    html += `
      <div style="margin-top: 1rem; display: flex; gap: 1.5rem; flex-wrap: wrap; justify-content: center; font-size: 0.85rem;">
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="width: 20px; height: 20px; background: var(--current-cell); border-radius: 4px;"></span>
          <span>Current Cell</span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="width: 20px; height: 20px; background: var(--comparing-cell); border-radius: 4px;"></span>
          <span>Comparing Cells</span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="width: 20px; height: 20px; background: var(--selected-item); border-radius: 4px;"></span>
          <span>Backtrack Path</span>
        </div>
      </div>
    `;

    els.dpTableContent.innerHTML = html;
  }

  function renderUnboundedDPTable(step) {
    const dp = step.dpSnapshot[0];
    const W = solver.capacity;

    let html = '<table class="dp-table unbounded-table">';

    // Header row (capacities)
    html += "<thead><tr>";
    html += '<th class="corner">w</th>';
    for (let w = 0; w <= W; w++) {
      html += `<th class="weight-header">${w}</th>`;
    }
    html += "</tr></thead>";

    // Single data row
    html += "<tbody><tr>";
    html += '<th class="item-header">dp[w]</th>';

    for (let w = 0; w <= W; w++) {
      let cellClass = "";

      if (step.currentCell && step.currentCell.col === w) {
        cellClass = "current-cell";
      } else if (
        step.backtrackCells &&
        step.backtrackCells.some((c) => c.col === w)
      ) {
        cellClass = "backtrack-cell";
      } else if (dp[w] > 0) {
        cellClass = "filled";
      }

      if (step.type === "optimal" && w === W) {
        cellClass = "optimal-cell";
      }

      html += `<td class="${cellClass}">${dp[w]}</td>`;
    }

    html += "</tr></tbody></table>";

    els.dpTableContent.innerHTML = html;
  }

  function renderCalculation(step) {
    if (!step.calculation) {
      els.calculationBox.classList.add("hidden");
      return;
    }

    els.calculationBox.classList.remove("hidden");
    const calc = step.calculation;

    let html = '<div class="calculation-content">';

    if (knapsackType === "unbounded") {
      html += `<p><strong>Capacity ${calc.capacity}</strong>: Best value = ${calc.result}${calc.itemUsed ? ` using Item ${calc.itemUsed}` : ""
        }</p>`;
    } else if (knapsackType === "bounded") {
      html += `<p><strong>Item ${calc.item}</strong> (w=${calc.weight}, v=${calc.value}, max=${calc.quantity}) at capacity ${calc.capacity}</p>`;
      html += `<p>Best: ${calc.chosen} → value = ${calc.result}</p>`;
    } else {
      html += `<p><strong>Processing Item ${calc.item}</strong> (weight = ${calc.weight}, value = ${calc.value}) at capacity ${calc.capacity}</p>`;

      html += '<div class="formula">';
      html += `<p>K[${calc.item}][${calc.capacity}] = ?</p>`;
      html += "</div>";

      if (!calc.canInclude) {
        html += `
          <div class="option skip chosen">
            <span>⛔</span>
            <div>
              <strong>Cannot Include</strong> (w<sub>${calc.item}</sub> = ${calc.weight} > capacity = ${calc.capacity})<br>
              K[${calc.item}][${calc.capacity}] = K[${calc.item - 1}][${calc.capacity}] = <strong>${calc.skipValue}</strong>
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="option skip ${calc.chosen === "skip" ? "chosen" : ""}">
            <span>❌</span>
            <div>
              <strong>Option 1: Skip Item ${calc.item}</strong><br>
              K[${calc.item - 1}][${calc.capacity}] = <strong>${calc.skipValue}</strong>
            </div>
          </div>
        `;

        html += `
          <div class="option take ${calc.chosen === "take" ? "chosen" : ""}">
            <span>✅</span>
            <div>
              <strong>Option 2: Take Item ${calc.item}</strong><br>
              v<sub>${calc.item}</sub> + K[${calc.item - 1}][${calc.capacity} - ${calc.weight}] = ${calc.value} + K[${calc.item - 1}][${calc.prevCapacity}] = ${calc.value} + ${calc.prevValue} = <strong>${calc.takeValue}</strong>
            </div>
          </div>
        `;

        const chosenText =
          calc.chosen === "take"
            ? "Take"
            : calc.chosen === "skip"
              ? "Skip"
              : "Either (same value)";
        html += `
          <div class="result">
            max(${calc.skipValue}, ${calc.takeValue}) = ${calc.result} → <strong>${chosenText}</strong>
          </div>
        `;
      }
    }

    html += "</div>";
    els.calculationContent.innerHTML = html;
  }

  function renderBacktrackStep(step) {
    if (step.type === "backtrack_start") {
      els.backtrackContent.innerHTML = `
        <div class="backtrack-step">
          <strong>Starting backtrack from ${knapsackType === "unbounded"
          ? `capacity ${solver.capacity}`
          : `K[${solver.n}][${solver.capacity}]`
        } = ${solver.maxValue}</strong>
        </div>
      `;
      return;
    }

    const existingContent = els.backtrackContent.innerHTML;
    const statusClass = step.itemSelected ? "item-selected" : "item-skipped";
    const statusIcon = step.itemSelected ? "✅" : "❌";
    const statusText = step.itemSelected ? "SELECTED" : "NOT SELECTED";

    const copiesText =
      step.copiesTaken && step.copiesTaken > 1
        ? ` (×${step.copiesTaken})`
        : "";

    els.backtrackContent.innerHTML =
      existingContent +
      `
      <div class="backtrack-step ${statusClass}">
        <span>${statusIcon}</span>
        <strong>Item ${step.selectedItem}: ${statusText}${copiesText}</strong>
        <p style="color: var(--text-muted); margin-top: 0.25rem; font-size: 0.9rem;">${step.description}</p>
      </div>
    `;
  }

  function renderSolution(solution) {
    let html = '<div class="solution-grid">';

    // Maximum Value
    html += `
      <div class="solution-item highlight">
        <h4>Maximum Value</h4>
        <div class="value">${solution.maxValue}</div>
      </div>
    `;

    // Total Weight
    html += `
      <div class="solution-item">
        <h4>Total Weight Used</h4>
        <div class="value">${solution.totalWeight} / ${solver.capacity}</div>
      </div>
    `;

    // Items Selected
    html += `
      <div class="solution-item">
        <h4>Items Selected</h4>
        <div class="value">${solution.items.length}</div>
      </div>
    `;

    html += "</div>";

    // Selected items list with counts
    html += '<div class="selected-items-list">';
    if (solution.counts && Object.keys(solution.counts).length > 0) {
      for (const [itemNum, count] of Object.entries(solution.counts)) {
        const idx = parseInt(itemNum) - 1;
        const w = solver.weights[idx];
        const v = solver.values[idx];
        const countText = count > 1 ? ` ×${count}` : "";
        html += `<span class="selected-item-tag">Item ${itemNum}${countText} (w=${w}, v=${v})</span>`;
      }
    } else {
      solution.items.forEach((itemNum) => {
        const w = solver.weights[itemNum - 1];
        const v = solver.values[itemNum - 1];
        html += `<span class="selected-item-tag">Item ${itemNum} (w=${w}, v=${v})</span>`;
      });
    }
    html += "</div>";

    // Summary
    const itemsSummary =
      solution.counts && Object.keys(solution.counts).length > 0
        ? Object.entries(solution.counts)
          .map(([k, v]) => (v > 1 ? `Item ${k} ×${v}` : `Item ${k}`))
          .join(", ")
        : solution.items.join(", ");

    html += `
      <div style="margin-top: 1.5rem; padding: 1rem; background: rgba(16, 185, 129, 0.1); border: 1px solid var(--accent-color); border-radius: 8px; text-align: center;">
        <strong style="color: var(--accent-color);">✓ Optimal Solution Found</strong>
        <p style="margin-top: 0.5rem; color: var(--text-muted);">
          By selecting [${itemsSummary}], we achieve maximum value of ${solution.maxValue} with total weight ${solution.totalWeight} (capacity: ${solver.capacity}).
        </p>
      </div>
    `;

    els.solutionDetails.innerHTML = html;
  }

  // ============================================================================
  // NAVIGATION
  // ============================================================================
  function navigateStep(delta) {
    const newStep = currentStep + delta;
    if (newStep >= 0 && newStep < solver.steps.length) {
      currentStep = newStep;
      renderStep(currentStep);
      updateStepIndicator();
    }
  }

  function updateStepIndicator() {
    els.stepIndicator.textContent = `Step ${currentStep + 1} / ${solver.steps.length}`;
  }

  function updateNavigationButtons() {
    els.prevStepBtn.disabled = currentStep === 0;
    els.nextStepBtn.disabled = currentStep === solver.steps.length - 1;
  }

  function toggleAutoSolve() {
    if (autoSolveInterval) {
      stopAutoSolve();
    } else {
      startAutoSolve();
    }
  }

  function startAutoSolve() {
    els.autoSolveBtn.textContent = "⏸ Pause";
    els.autoSolveBtn.classList.add("secondary");
    els.autoSolveBtn.classList.remove("accent");

    autoSolveInterval = setInterval(() => {
      if (currentStep < solver.steps.length - 1) {
        navigateStep(1);
      } else {
        stopAutoSolve();
      }
    }, 1000);
  }

  function stopAutoSolve() {
    if (autoSolveInterval) {
      clearInterval(autoSolveInterval);
      autoSolveInterval = null;
    }
    els.autoSolveBtn.textContent = "▶ Auto Solve (Animate)";
    els.autoSolveBtn.classList.remove("secondary");
    els.autoSolveBtn.classList.add("accent");
  }

  function skipToEnd() {
    stopAutoSolve();
    currentStep = solver.steps.length - 1;

    // Clear and rebuild backtrack content for final view
    els.backtrackSection.classList.remove("hidden");
    els.backtrackContent.innerHTML = "";

    // Replay backtrack steps
    solver.steps.forEach((step) => {
      if (step.type === "backtrack_start" || step.type === "backtrack") {
        renderBacktrackStep(step);
      }
    });

    renderStep(currentStep);
    updateStepIndicator();
  }
});
