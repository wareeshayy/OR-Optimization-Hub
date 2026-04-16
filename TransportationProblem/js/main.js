// ============================================
// MAIN APPLICATION CONTROLLER
// ============================================

// Global state
let currentProblem = {
  costs: [],
  supply: [],
  demand: [],
  originalCosts: [],
  originalSupply: [],
  originalDemand: [],
};

let currentSolution = null;
let currentMODIResult = null;

let sourcesInput,
  destinationsInput,
  matrixContainer,
  methodSelect,
  methodInfoBox,
  solveBtn,
  generateBtn,
  clearBtn,
  inputSection,
  visualizationSection,
  problemSetupContainer,
  initialSolutionContainer,
  modiContainer,
  finalSolutionContainer,
  toggleFormatBtn;

// Initialize when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

function initializeApp() {
  sourcesInput = document.getElementById("sources-input");
  destinationsInput = document.getElementById("destinations-input");
  matrixContainer = document.getElementById("matrix-container");
  methodSelect = document.getElementById("method-select");
  methodInfoBox = document.getElementById("method-info-box");
  solveBtn = document.getElementById("solve-btn");
  generateBtn = document.getElementById("generate-btn");
  clearBtn = document.getElementById("clear-btn");
  inputSection = document.getElementById("input-section");
  visualizationSection = document.getElementById("visualization-section");
  problemSetupContainer = document.getElementById("problem-setup-container");
  initialSolutionContainer = document.getElementById(
    "initial-solution-container"
  );
  modiContainer = document.getElementById("modi-container");
  finalSolutionContainer = document.getElementById("final-solution-container");
  toggleFormatBtn = document.getElementById("toggle-format-btn");

  // Event listeners
  sourcesInput.addEventListener("change", updateMatrixInputs);
  destinationsInput.addEventListener("change", updateMatrixInputs);
  methodSelect.addEventListener("change", onMethodChange);
  solveBtn.addEventListener("click", solveProblem);
  generateBtn.addEventListener("click", generateRandomProblemUI);
  clearBtn.addEventListener("click", clearInputs);
  if (toggleFormatBtn) {
    toggleFormatBtn.addEventListener("click", toggleFormat);
  }

  // Initialize with default problem
  updateMatrixInputs();
  loadDefaultProblem();
}

function updateMatrixInputs() {
  const sources = parseInt(sourcesInput.value) || 3;
  const destinations = parseInt(destinationsInput.value) || 4;

  // Bounds checking
  if (sources < 2 || sources > 10) {
    sourcesInput.value = Math.max(2, Math.min(10, sources));
    return;
  }

  if (destinations < 2 || destinations > 10) {
    destinationsInput.value = Math.max(2, Math.min(10, destinations));
    return;
  }

  const isModiOnly = methodSelect && methodSelect.value === "modi_only";
  buildMatrixInputs(sources, destinations, isModiOnly);
}

function onMethodChange() {
  // Update info box based on selected method
  const method = methodSelect.value;
  if (methodInfoBox) {
    if (method === "modi_only") {
      methodInfoBox.innerHTML = `
        <p style="font-size: 0.9rem; color: var(--text-muted)">
          📝 <strong>MODI Only Mode:</strong> Enter the cost matrix along with your 
          existing IBFS allocations (in parentheses format). The MODI method will verify 
          optimality and improve the solution if needed.
        </p>
      `;
      methodInfoBox.style.borderLeftColor = "var(--warning-color, #f59e0b)";
    } else {
      methodInfoBox.innerHTML = `
        <p style="font-size: 0.9rem; color: var(--text-muted)">
          💡 The selected method will find an initial feasible solution,
          then MODI (Modified Distribution) will verify and optimize it.
        </p>
      `;
      methodInfoBox.style.borderLeftColor = "var(--accent-color)";
    }
  }
  // Rebuild matrix inputs to show/hide allocation fields
  updateMatrixInputs();
}

function buildMatrixInputs(m, n, isModiOnly = false) {
  let html = '<div class="matrix-container"><div class="matrix-grid">';

  // Header row with destination labels
  html += '<div class="matrix-row">';
  html += '<div class="matrix-label"></div>'; // Empty corner
  for (let j = 0; j < n; j++) {
    html += `<div class="matrix-header">D${j + 1}</div>`;
  }
  html += '<div class="matrix-header">Supply</div>';
  html += "</div>";

  // Cost matrix rows
  for (let i = 0; i < m; i++) {
    html += '<div class="matrix-row">';
    html += `<div class="matrix-label">S${i + 1}</div>`;

    // Cost cells (with optional allocation input for MODI-only mode)
    for (let j = 0; j < n; j++) {
      if (isModiOnly) {
        // Dual input: cost on top, allocation (in parentheses style) below
        html += `<div class="matrix-cell dual-input">
          <input type="number" min="0" value="0" data-type="cost" data-row="${i}" data-col="${j}" class="cost-input" placeholder="Cost" title="Cost" />
          <input type="number" min="0" value="" data-type="allocation" data-row="${i}" data-col="${j}" class="allocation-input" placeholder="(Alloc)" title="Allocation (leave empty for 0)" />
        </div>`;
      } else {
        html += `<div class="matrix-cell">
          <input type="number" min="0" value="0" data-type="cost" data-row="${i}" data-col="${j}" />
        </div>`;
      }
    }

    // Supply cell
    html += `<div class="matrix-cell">
      <input type="number" min="0" value="0" data-type="supply" data-row="${i}" />
    </div>`;

    html += "</div>";
  }

  // Demand row
  html += '<div class="matrix-row">';
  html += '<div class="matrix-label">Demand</div>';
  for (let j = 0; j < n; j++) {
    html += `<div class="matrix-cell">
      <input type="number" min="0" value="0" data-type="demand" data-col="${j}" />
    </div>`;
  }
  html += '<div class="matrix-cell"></div>'; // Empty corner
  html += "</div>";

  html += "</div></div>";

  matrixContainer.innerHTML = html;
}

function readProblemFromInputs() {
  const m = parseInt(sourcesInput.value);
  const n = parseInt(destinationsInput.value);

  const costs = createMatrix(m, n, 0);
  const supply = Array(m).fill(0);
  const demand = Array(n).fill(0);

  // Read costs
  const costInputs = document.querySelectorAll('[data-type="cost"]');
  costInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    const j = parseInt(input.dataset.col);
    costs[i][j] = parseFloat(input.value) || 0;
  });

  // Read supply
  const supplyInputs = document.querySelectorAll('[data-type="supply"]');
  supplyInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    supply[i] = parseFloat(input.value) || 0;
  });

  // Read demand
  const demandInputs = document.querySelectorAll('[data-type="demand"]');
  demandInputs.forEach((input) => {
    const j = parseInt(input.dataset.col);
    demand[j] = parseFloat(input.value) || 0;
  });

  return { costs, supply, demand };
}

function readAllocationFromInputs() {
  const m = parseInt(sourcesInput.value);
  const n = parseInt(destinationsInput.value);
  const allocation = createMatrix(m, n, 0);

  // Read allocations
  const allocationInputs = document.querySelectorAll('[data-type="allocation"]');
  allocationInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    const j = parseInt(input.dataset.col);
    // Empty or non-numeric values are treated as 0
    allocation[i][j] = parseFloat(input.value) || 0;
  });

  return allocation;
}

function solveProblem() {
  // Read problem
  const { costs, supply, demand } = readProblemFromInputs();

  // Validate
  const errors = validateInputs(costs, supply, demand);
  if (errors.length > 0) {
    alert("Validation Errors:\n" + errors.join("\n"));
    return;
  }

  // Check if all values are zero
  const totalSupply = supply.reduce((a, b) => a + b, 0);
  const totalDemand = demand.reduce((a, b) => a + b, 0);
  if (totalSupply === 0 || totalDemand === 0) {
    alert("Please enter valid supply and demand values (cannot all be zero)");
    return;
  }

  // Store original problem
  currentProblem.originalCosts = deepCopy(costs);
  currentProblem.originalSupply = [...supply];
  currentProblem.originalDemand = [...demand];

  // Balance if needed
  const balanced = balanceProblem(costs, supply, demand);
  currentProblem.costs = balanced.costs;
  currentProblem.supply = balanced.supply;
  currentProblem.demand = balanced.demand;
  currentProblem.balanceInfo = balanced.balanceInfo;
  currentProblem.wasBalanced = balanced.wasBalanced;

  // Get selected method
  const method = methodSelect.value;

  // Solve using selected method
  let result;
  switch (method) {
    case "nw":
      result = northwestCorner(
        currentProblem.costs,
        currentProblem.supply,
        currentProblem.demand
      );
      break;
    case "lcm":
      result = leastCostMethod(
        currentProblem.costs,
        currentProblem.supply,
        currentProblem.demand
      );
      break;
    case "vam":
      result = vogelsMethod(
        currentProblem.costs,
        currentProblem.supply,
        currentProblem.demand
      );
      break;
    case "modi_only":
      // MODI-only mode: read user-provided IBFS allocation directly
      const userAllocation = readAllocationFromInputs();

      // Validate the user-provided IBFS
      const m = currentProblem.costs.length;
      const n = currentProblem.costs[0].length;
      const requiredAllocations = m + n - 1;
      const actualAllocations = countAllocations(userAllocation);

      // Calculate row and column totals from allocation
      const rowTotals = userAllocation.map(row => row.reduce((a, b) => a + b, 0));
      const colTotals = Array(n).fill(0);
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < n; j++) {
          colTotals[j] += userAllocation[i][j];
        }
      }

      // Check if allocation totals match supply/demand
      let allocationErrors = [];
      for (let i = 0; i < m; i++) {
        if (Math.abs(rowTotals[i] - currentProblem.supply[i]) > 0.01) {
          allocationErrors.push(`Row S${i + 1}: allocated ${rowTotals[i]} ≠ supply ${currentProblem.supply[i]}`);
        }
      }
      for (let j = 0; j < n; j++) {
        if (Math.abs(colTotals[j] - currentProblem.demand[j]) > 0.01) {
          allocationErrors.push(`Col D${j + 1}: allocated ${colTotals[j]} ≠ demand ${currentProblem.demand[j]}`);
        }
      }

      if (allocationErrors.length > 0) {
        alert("IBFS Validation Errors:\n\nYour allocations don't satisfy supply/demand constraints:\n\n" + allocationErrors.join("\n") + "\n\nPlease check your allocation values.");
        return;
      }

      // Warn about degeneracy (but proceed - MODI will resolve it)
      if (actualAllocations < requiredAllocations) {
        console.info(`Degeneracy detected: ${actualAllocations} allocations, need ${requiredAllocations}. MODI will add epsilon values.`);
      } else if (actualAllocations > requiredAllocations) {
        alert(`Warning: You have ${actualAllocations} allocations but only ${requiredAllocations} are allowed (m + n - 1 = ${m} + ${n} - 1).\n\nThis may indicate an invalid IBFS. Please check your allocations.`);
        return;
      }

      const initialCost = calculateTotalCost(userAllocation, currentProblem.costs);
      result = {
        method: "User-Provided IBFS",
        allocation: userAllocation,
        steps: [], // No initial method steps
        totalCost: initialCost,
        isDegenerate: actualAllocations < requiredAllocations,
        actualAllocations,
        requiredAllocations
      };
      break;
    default:
      alert("Please select a method");
      return;
  }

  currentSolution = result;

  // Apply MODI
  currentMODIResult = modiMethod(result.allocation, currentProblem.costs);

  // Display results
  displayResults();
}

function displayResults() {
  // Show visualization section
  visualizationSection.classList.remove("hidden");
  if (toggleFormatBtn) {
    toggleFormatBtn.classList.remove("hidden");
  }

  // Scroll to visualization
  visualizationSection.scrollIntoView({ behavior: "smooth" });

  // Get current display mode
  const useFraction = getDisplayMode() === "fraction";

  // Calculate feasibility metrics
  const origM = currentProblem.originalCosts.length;
  const origN = currentProblem.originalCosts[0].length;
  const m = currentProblem.costs.length;
  const n = currentProblem.costs[0].length;
  const totalOrigSupply = currentProblem.originalSupply.reduce((a, b) => a + b, 0);
  const totalOrigDemand = currentProblem.originalDemand.reduce((a, b) => a + b, 0);
  const requiredBasicVariables = m + n - 1;
  const isBalanced = currentProblem.wasBalanced;

  // Feasibility Panel
  let setupHTML = '<div class="feasibility-panel">';

  // Balance Status
  setupHTML += `<div class="feasibility-item ${isBalanced ? 'success' : 'warning'}">
    <div class="label">Balance Status</div>
    <div class="value">
      <span class="icon">${isBalanced ? '✓' : '⚠️'}</span>
      <span>${isBalanced ? 'Balanced' : 'Unbalanced'}</span>
    </div>
  </div>`;

  // Supply vs Demand
  const supplyDemandMatch = totalOrigSupply === totalOrigDemand;
  setupHTML += `<div class="feasibility-item ${supplyDemandMatch ? 'success' : 'warning'}">
    <div class="label">Supply vs Demand</div>
    <div class="value">
      <span>${formatValue(totalOrigSupply, useFraction)} vs ${formatValue(totalOrigDemand, useFraction)}</span>
    </div>
  </div>`;

  // Required Basic Variables
  setupHTML += `<div class="feasibility-item success">
    <div class="label">Required Basic Variables</div>
    <div class="value">
      <span>m + n - 1 = ${m} + ${n} - 1 = ${requiredBasicVariables}</span>
    </div>
  </div>`;

  // Problem Size
  setupHTML += `<div class="feasibility-item">
    <div class="label">Problem Size</div>
    <div class="value">
      <span>${origM} Sources × ${origN} Destinations</span>
    </div>
  </div>`;

  setupHTML += '</div>';

  // Show balance fix info if unbalanced
  if (!isBalanced) {
    setupHTML += '<div class="info-box warning" style="margin-top: 1rem;">';
    setupHTML += "<h4>⚠️ Problem Balancing Applied</h4>";
    setupHTML += `<p>${currentProblem.balanceInfo.message}</p>`;

    if (currentProblem.balanceInfo.type === "dummy_destination") {
      setupHTML += `<p class="balance-fix">✓ Added <strong>Dummy Destination (D${n})</strong> with demand = ${currentProblem.balanceInfo.dummyAmount} and zero costs</p>`;
    } else if (currentProblem.balanceInfo.type === "dummy_source") {
      setupHTML += `<p class="balance-fix">✓ Added <strong>Dummy Source (S${m})</strong> with supply = ${currentProblem.balanceInfo.dummyAmount} and zero costs</p>`;
    }
    setupHTML += "</div>";
  }

  // Show balanced problem table header
  setupHTML += '<div class="info-box" style="margin-top: 1rem;">';
  setupHTML += "<h3>📋 Transportation Table</h3>";
  setupHTML += `<p>Working with: ${m} Sources × ${n} Destinations</p>`;
  setupHTML += "</div>";

  problemSetupContainer.innerHTML = setupHTML;

  // Display the cost matrix with supply and demand
  const tableContainer = document.createElement("div");
  displayInputMatrix(
    currentProblem.costs,
    currentProblem.supply,
    currentProblem.demand,
    tableContainer
  );
  problemSetupContainer.appendChild(tableContainer);

  // Display initial solution
  let initialHTML = '<div class="info-box">';
  const isModiOnly = methodSelect.value === "modi_only";
  initialHTML += `<h3>Initial Solution - <span class="method-badge ${methodSelect.value}">${currentSolution.method}</span></h3>`;
  initialHTML += `<p>Total Cost: <strong>${formatValue(
    currentSolution.totalCost,
    useFraction
  )}</strong></p>`;
  initialHTML += "</div>";

  initialSolutionContainer.innerHTML = initialHTML;

  // For MODI-only mode, show the user-provided allocation table instead of method steps
  if (isModiOnly || currentSolution.steps.length === 0) {
    // Show the allocation table directly
    const allocationTableContainer = document.createElement("div");
    allocationTableContainer.innerHTML = `
      <div class="info-box success" style="margin-top: 1rem;">
        <h4>📋 User-Provided Initial Basic Feasible Solution</h4>
        <p style="font-size: 0.9rem; color: var(--text-muted);">
          The IBFS was entered manually. MODI method will now verify optimality.
        </p>
      </div>
    `;

    // Create table showing the user's allocation
    const tableTitle = document.createElement("h4");
    tableTitle.style.cssText = "margin-top: 1rem; margin-bottom: 0.5rem;";
    tableTitle.textContent = "Initial Allocation Table:";
    allocationTableContainer.appendChild(tableTitle);

    displayAllocationTable(
      currentSolution.allocation,
      currentProblem.costs,
      currentProblem.supply,
      currentProblem.demand,
      null,
      "User-Provided IBFS",
      null,
      null
    );

    initialSolutionContainer.appendChild(allocationTableContainer);
  } else {
    displayAllSteps(
      currentSolution.steps,
      currentProblem.costs,
      currentProblem.supply,
      currentProblem.demand,
      initialSolutionContainer
    );
  }

  // Display MODI results
  let modiHTML = '<div class="info-box danger">';
  modiHTML +=
    '<h3>MODI Verification <span class="method-badge modi">MODI</span></h3>';
  modiHTML += `<p>Verifying optimality and improving solution if possible...</p>`;
  modiHTML += "</div>";

  modiContainer.innerHTML = modiHTML;
  displayMODISteps(
    currentMODIResult.steps,
    currentProblem.costs,
    currentProblem.supply,
    currentProblem.demand,
    modiContainer
  );

  // Display final solution
  finalSolutionContainer.innerHTML = displayFinalSolution(
    currentMODIResult.allocation,
    currentProblem.costs,
    currentProblem.supply,
    currentProblem.demand,
    currentSolution.method + " + MODI"
  );
}

function generateRandomProblemUI() {
  const sources = parseInt(sourcesInput.value) || 3;
  const destinations = parseInt(destinationsInput.value) || 4;

  const problem = generateRandomProblem(sources, destinations);

  // Fill inputs with generated problem
  const costInputs = document.querySelectorAll('[data-type="cost"]');
  costInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    const j = parseInt(input.dataset.col);
    input.value = problem.costs[i][j];
  });

  const supplyInputs = document.querySelectorAll('[data-type="supply"]');
  supplyInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    input.value = problem.supply[i];
  });

  const demandInputs = document.querySelectorAll('[data-type="demand"]');
  demandInputs.forEach((input) => {
    const j = parseInt(input.dataset.col);
    input.value = problem.demand[j];
  });
}

function loadDefaultProblem() {
  // Default 3x4 balanced problem
  const defaultCosts = [
    [2, 3, 11, 7],
    [1, 0, 6, 1],
    [5, 8, 15, 9],
  ];
  const defaultSupply = [6, 10, 12];
  const defaultDemand = [7, 5, 7, 9];

  // Fill inputs
  const costInputs = document.querySelectorAll('[data-type="cost"]');
  costInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    const j = parseInt(input.dataset.col);
    if (i < defaultCosts.length && j < defaultCosts[0].length) {
      input.value = defaultCosts[i][j];
    }
  });

  const supplyInputs = document.querySelectorAll('[data-type="supply"]');
  supplyInputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    if (i < defaultSupply.length) {
      input.value = defaultSupply[i];
    }
  });

  const demandInputs = document.querySelectorAll('[data-type="demand"]');
  demandInputs.forEach((input) => {
    const j = parseInt(input.dataset.col);
    if (j < defaultDemand.length) {
      input.value = defaultDemand[j];
    }
  });
}

function clearInputs() {
  const allInputs = matrixContainer.querySelectorAll("input[type='number']");
  allInputs.forEach((input) => {
    input.value = 0;
  });

  // Hide visualization
  visualizationSection.classList.add("hidden");
  if (toggleFormatBtn) {
    toggleFormatBtn.classList.add("hidden");
  }
}

function toggleFormat() {
  const newMode = toggleDisplayMode();

  if (toggleFormatBtn) {
    if (newMode === "fraction") {
      toggleFormatBtn.textContent = "Show as Decimals";
    } else {
      toggleFormatBtn.textContent = "Show as Fractions";
    }
  }

  // Re-render if we have a solution
  if (currentSolution && currentMODIResult) {
    displayResults();
  }
}
