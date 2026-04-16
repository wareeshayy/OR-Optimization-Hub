// ============================================
// VISUALIZATION FUNCTIONS
// ============================================

let currentDisplayMode = "decimal"; // 'decimal' or 'fraction'

// ============================================
// STEP CONTROLLER WITH AUTO-PLAY
// ============================================

/**
 * Create step controller with play/pause, speed, and slider controls
 * @param {string} containerId - Unique ID for this controller
 * @param {number} totalSteps - Total number of steps
 * @param {function} onStepChange - Callback when step changes
 * @param {function} getStepType - Function to get step type label
 * @returns {object} Controller state and methods
 */
function createStepController(containerId, totalSteps, onStepChange, getStepType) {
  const state = {
    currentStep: 0,
    isPlaying: false,
    speed: 1,
    intervalId: null,
  };

  function getSpeedMs() {
    const baseDuration = 2000; // 2 seconds at 1x
    return baseDuration / state.speed;
  }

  function play() {
    if (state.isPlaying) return;
    state.isPlaying = true;
    updateUI();

    state.intervalId = setInterval(() => {
      if (state.currentStep < totalSteps - 1) {
        state.currentStep++;
        onStepChange(state.currentStep);
        updateUI();
      } else {
        pause();
      }
    }, getSpeedMs());
  }

  function pause() {
    state.isPlaying = false;
    if (state.intervalId) {
      clearInterval(state.intervalId);
      state.intervalId = null;
    }
    updateUI();
  }

  function goToStep(step) {
    pause();
    state.currentStep = Math.max(0, Math.min(totalSteps - 1, step));
    onStepChange(state.currentStep);
    updateUI();
  }

  function updateUI() {
    const container = document.getElementById(containerId);
    if (!container) return;

    const playBtn = container.querySelector('.play-pause');
    const slider = container.querySelector('.step-slider');
    const prevBtn = container.querySelector('.prev-btn');
    const nextBtn = container.querySelector('.next-btn');
    const firstBtn = container.querySelector('.first-btn');
    const lastBtn = container.querySelector('.last-btn');
    const stepDisplay = container.querySelector('.current-step');
    const stepTypeDisplay = container.querySelector('.step-type');

    if (playBtn) {
      playBtn.innerHTML = state.isPlaying ? '⏸' : '▶';
      playBtn.classList.toggle('playing', state.isPlaying);
    }
    if (slider) slider.value = state.currentStep;
    if (prevBtn) prevBtn.disabled = state.currentStep === 0;
    if (nextBtn) nextBtn.disabled = state.currentStep >= totalSteps - 1;
    if (firstBtn) firstBtn.disabled = state.currentStep === 0;
    if (lastBtn) lastBtn.disabled = state.currentStep >= totalSteps - 1;
    if (stepDisplay) stepDisplay.textContent = `Step ${state.currentStep + 1} of ${totalSteps}`;
    if (stepTypeDisplay && getStepType) stepTypeDisplay.textContent = getStepType(state.currentStep);
  }

  function render() {
    const stepTypeLabel = getStepType ? getStepType(state.currentStep) : '';

    return `
      <div id="${containerId}" class="step-controller">
        <div class="step-controller-header">
          <div class="step-controller-title">
            <span class="step-badge">${state.currentStep + 1}/${totalSteps}</span>
            <span>Step Navigation</span>
          </div>
          <div class="speed-control">
            <label>Speed:</label>
            <select class="speed-select">
              <option value="0.5">0.5x</option>
              <option value="1" selected>1x</option>
              <option value="2">2x</option>
              <option value="3">3x</option>
            </select>
          </div>
        </div>
        
        <div class="playback-controls">
          <button class="playback-btn first-btn" ${state.currentStep === 0 ? 'disabled' : ''}>⏮</button>
          <button class="playback-btn prev-btn" ${state.currentStep === 0 ? 'disabled' : ''}>⏪</button>
          <button class="playback-btn play-pause ${state.isPlaying ? 'playing' : ''}">${state.isPlaying ? '⏸' : '▶'}</button>
          <button class="playback-btn next-btn" ${state.currentStep >= totalSteps - 1 ? 'disabled' : ''}>⏩</button>
          <button class="playback-btn last-btn" ${state.currentStep >= totalSteps - 1 ? 'disabled' : ''}>⏭</button>
        </div>
        
        <div class="step-slider-container">
          <input type="range" class="step-slider" min="0" max="${totalSteps - 1}" value="${state.currentStep}">
          <div class="step-slider-labels">
            <span>Start</span>
            <span>Step ${state.currentStep + 1}</span>
            <span>End</span>
          </div>
        </div>
        
        <div class="step-info-display">
          <div class="current-step">Step ${state.currentStep + 1} of ${totalSteps}</div>
          ${stepTypeLabel ? `<div class="step-type">${stepTypeLabel}</div>` : ''}
        </div>
      </div>
    `;
  }

  function attachListeners() {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.querySelector('.play-pause')?.addEventListener('click', () => {
      if (state.isPlaying) pause();
      else play();
    });

    container.querySelector('.prev-btn')?.addEventListener('click', () => goToStep(state.currentStep - 1));
    container.querySelector('.next-btn')?.addEventListener('click', () => goToStep(state.currentStep + 1));
    container.querySelector('.first-btn')?.addEventListener('click', () => goToStep(0));
    container.querySelector('.last-btn')?.addEventListener('click', () => goToStep(totalSteps - 1));

    container.querySelector('.step-slider')?.addEventListener('input', (e) => {
      goToStep(parseInt(e.target.value));
    });

    container.querySelector('.speed-select')?.addEventListener('change', (e) => {
      state.speed = parseFloat(e.target.value);
      if (state.isPlaying) {
        pause();
        play();
      }
    });
  }

  return {
    state,
    render,
    attachListeners,
    goToStep,
    play,
    pause,
    updateUI,
    cleanup: () => {
      if (state.intervalId) clearInterval(state.intervalId);
    }
  };
}

// ============================================
// ENHANCED UV CALCULATION DISPLAY
// ============================================

/**
 * Display detailed UV calculation steps
 */
function displayUVCalculationDetails(u, v, calculationSteps) {
  if (!calculationSteps || calculationSteps.length === 0) return '';

  let html = '<div class="uv-calculation-steps">';
  html += '<h4>📐 Dual Variables Calculation Steps</h4>';

  calculationSteps.forEach((step, index) => {
    html += `
      <div class="uv-step">
        <span class="step-num">${index + 1}</span>
        <span class="equation">${step}</span>
      </div>
    `;
  });

  // UV Values Summary
  html += '<div class="uv-values-summary">';
  u.forEach((val, i) => {
    html += `
      <div class="uv-value-item">
        <div class="label">u<sub>${i + 1}</sub></div>
        <div class="value">${val !== null ? formatValue(val, getDisplayMode() === 'fraction') : '?'}</div>
      </div>
    `;
  });
  v.forEach((val, j) => {
    html += `
      <div class="uv-value-item">
        <div class="label">v<sub>${j + 1}</sub></div>
        <div class="value">${val !== null ? formatValue(val, getDisplayMode() === 'fraction') : '?'}</div>
      </div>
    `;
  });
  html += '</div>';

  html += '</div>';
  return html;
}

// ============================================
// ENHANCED LOOP VISUALIZATION
// ============================================

/**
 * Display enhanced loop visualization with table highlighting and theta calculation
 */
function displayClosedLoopEnhanced(loop, allocation, costs) {
  if (!loop || loop.length < 4) return '';

  const m = allocation.length;
  const n = allocation[0].length;

  // Create a map of loop cells with their signs
  const loopCellMap = new Map();
  loop.forEach((cell, index) => {
    const key = `${cell[0]},${cell[1]}`;
    loopCellMap.set(key, index % 2 === 0 ? 'plus' : 'minus');
  });

  // Calculate theta (minimum value at minus positions)
  let theta = Infinity;
  let thetaValues = [];
  for (let i = 1; i < loop.length; i += 2) {
    const [r, c] = loop[i];
    const value = allocation[r][c];
    thetaValues.push({ row: r, col: c, value });
    if (value < theta) theta = value;
  }

  let html = '<div class="loop-visualization-enhanced">';
  html += '<h4>🔄 Closed Loop / Cycle Found</h4>';

  // Loop path display
  html += '<div class="loop-path-enhanced">';
  loop.forEach((cell, index) => {
    const [r, c] = cell;
    const sign = index % 2 === 0 ? 'plus' : 'minus';
    const value = allocation[r][c];
    const displayValue = value > 0 && value < 0.001 ? 'ε' : formatValue(value, getDisplayMode() === 'fraction');

    html += `
      <div class="loop-node ${sign}">
        <span class="node-label">${sign === 'plus' ? '+' : '−'} (S${r + 1}, D${c + 1})</span>
        <span class="node-value">${displayValue}</span>
      </div>
    `;

    if (index < loop.length - 1) {
      html += '<span class="loop-arrow-enhanced">→</span>';
    }
  });
  html += '</div>';

  // Loop table with highlights
  html += '<div class="loop-table-container">';
  html += '<table class="loop-table">';

  // Header
  html += '<thead><tr><th></th>';
  for (let j = 0; j < n; j++) {
    html += `<th>D${j + 1}</th>`;
  }
  html += '</tr></thead><tbody>';

  // Rows
  for (let i = 0; i < m; i++) {
    html += `<tr><th>S${i + 1}</th>`;
    for (let j = 0; j < n; j++) {
      const key = `${i},${j}`;
      const loopSign = loopCellMap.get(key);
      const cellClass = loopSign ? `loop-cell-${loopSign}` : '';
      const value = allocation[i][j];
      const displayValue = value > 0 && value < 0.001 ? 'ε' : (value > 0 ? formatValue(value, getDisplayMode() === 'fraction') : '-');

      html += `<td class="${cellClass}">${displayValue}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table></div>';

  // Theta calculation
  html += '<div class="theta-calculation">';
  html += '<h5>θ (Theta) Calculation</h5>';
  html += '<div class="theta-formula">θ = min(values at − positions)</div>';
  html += `<div class="theta-formula">θ = min(${thetaValues.map(t => {
    const v = t.value > 0 && t.value < 0.001 ? 'ε' : formatValue(t.value, getDisplayMode() === 'fraction');
    return `${v}`;
  }).join(', ')})</div>`;
  html += `<div class="theta-result">θ = ${theta > 0 && theta < 0.001 ? 'ε' : formatValue(theta, getDisplayMode() === 'fraction')}</div>`;
  html += '</div>';

  html += '</div>';
  return html;
}

/**
 * Display the input problem (cost matrix with supply and demand)
 */
function displayInputMatrix(costs, supply, demand, container) {
  const m = costs.length;
  const n = costs[0].length;

  let html = '<div class="table-wrapper"><table class="transport-table">';

  // Header row
  html += "<thead><tr><th>From \\ To</th>";
  for (let j = 0; j < n; j++) {
    // Check if this is a dummy column using the global currentProblem
    const isDummy =
      typeof currentProblem !== "undefined" &&
      currentProblem.balanceInfo &&
      currentProblem.balanceInfo.type === "dummy_destination" &&
      j === n - 1 &&
      !currentProblem.wasBalanced;
    html += `<th class="demand-header${isDummy ? " dummy-header" : ""}">D${j + 1
      }${isDummy ? " (Dummy)" : ""}</th>`;
  }
  html += '<th class="supply-header">Supply</th></tr></thead><tbody>';

  // Cost rows
  for (let i = 0; i < m; i++) {
    // Check if this is a dummy row using the global currentProblem
    const isDummyRow =
      typeof currentProblem !== "undefined" &&
      currentProblem.balanceInfo &&
      currentProblem.balanceInfo.type === "dummy_source" &&
      i === m - 1 &&
      !currentProblem.wasBalanced;
    html += `<tr><th class="supply-header${isDummyRow ? " dummy-header" : ""
      }">S${i + 1}${isDummyRow ? " (Dummy)" : ""}</th>`;
    for (let j = 0; j < n; j++) {
      html += `<td>${formatValue(
        costs[i][j],
        currentDisplayMode === "fraction"
      )}</td>`;
    }
    html += `<td class="supply-header"><strong>${formatValue(
      supply[i],
      currentDisplayMode === "fraction"
    )}</strong></td></tr>`;
  }

  // Demand row
  html += '<tr><th class="demand-header">Demand</th>';
  for (let j = 0; j < n; j++) {
    html += `<td class="demand-header"><strong>${formatValue(
      demand[j],
      currentDisplayMode === "fraction"
    )}</strong></td>`;
  }
  html += "<td></td></tr>";

  html += "</tbody></table></div>";

  container.innerHTML = html;
}

/**
 * Display allocation table with current state - Enhanced version
 */
function displayAllocationTable(
  allocation,
  costs,
  supply,
  demand,
  selectedCell = null,
  title = "Current Allocation",
  remainingSupply = null,
  remainingDemand = null
) {
  const m = allocation.length;
  const n = allocation[0].length;

  // Check for dummy column/row using global currentProblem
  const hasDummyCol =
    typeof currentProblem !== "undefined" &&
    currentProblem.balanceInfo &&
    currentProblem.balanceInfo.type === "dummy_destination" &&
    !currentProblem.wasBalanced;
  const hasDummyRow =
    typeof currentProblem !== "undefined" &&
    currentProblem.balanceInfo &&
    currentProblem.balanceInfo.type === "dummy_source" &&
    !currentProblem.wasBalanced;

  let html = `<h4>${title}</h4>`;
  html += '<div class="table-wrapper"><table class="transport-table">';

  // Header
  html += "<thead><tr><th>From \\ To</th>";
  for (let j = 0; j < n; j++) {
    const isDummyCol = hasDummyCol && j === n - 1;
    html += `<th class="${isDummyCol ? "dummy-header" : ""}">D${j + 1}${isDummyCol ? " (Dummy)" : ""
      }</th>`;
  }
  html += "<th>Supply</th>";
  if (remainingSupply) {
    html += "<th>Remaining</th>";
  }
  html += "</tr></thead><tbody>";

  // Rows
  for (let i = 0; i < m; i++) {
    const isDummyRow = hasDummyRow && i === m - 1;
    html += `<tr><th class="${isDummyRow ? "dummy-header" : ""}">S${i + 1}${isDummyRow ? " (Dummy)" : ""
      }</th>`;
    for (let j = 0; j < n; j++) {
      let cellClass = "";
      let content = "";

      if (allocation[i][j] > 0 && allocation[i][j] < 0.001) {
        // Epsilon allocation
        content = "ε";
        cellClass = "allocated-cell epsilon-cell";
      } else if (allocation[i][j] > 0) {
        content = formatValue(
          allocation[i][j],
          currentDisplayMode === "fraction"
        );
        cellClass = "allocated-cell";
      } else {
        content = "-";
      }

      if (selectedCell && selectedCell.row === i && selectedCell.col === j) {
        cellClass = "selected-cell";
      }

      html += `<td class="${cellClass}">
        <div class="cell-allocation">${content}</div>
        <div class="cell-cost">c=${costs[i][j]}</div>
      </td>`;
    }

    // Supply column
    html += `<td class="supply-cell">${formatValue(
      supply[i],
      currentDisplayMode === "fraction"
    )}</td>`;

    // Remaining supply column
    if (remainingSupply) {
      const remaining = remainingSupply[i];
      const isZero = Math.abs(remaining) < 0.001;
      html += `<td class="remaining-cell ${isZero ? "exhausted" : ""
        }">${formatValue(remaining, currentDisplayMode === "fraction")}</td>`;
    }

    html += "</tr>";
  }

  // Demand row
  html += "<tr><th>Demand</th>";
  for (let j = 0; j < n; j++) {
    html += `<td class="demand-cell">${formatValue(
      demand[j],
      currentDisplayMode === "fraction"
    )}</td>`;
  }
  html += "<td></td>";
  if (remainingSupply) {
    html += "<td></td>";
  }
  html += "</tr>";

  // Remaining demand row
  if (remainingDemand) {
    html += "<tr><th>Remaining</th>";
    for (let j = 0; j < n; j++) {
      const remaining = remainingDemand[j];
      const isZero = Math.abs(remaining) < 0.001;
      html += `<td class="remaining-cell ${isZero ? "exhausted" : ""
        }">${formatValue(remaining, currentDisplayMode === "fraction")}</td>`;
    }
    html += "<td></td><td></td></tr>";
  }

  html += "</tbody></table></div>";

  return html;
}

/**
 * Display a step in the solution process - Enhanced version
 */
function displayStep(step, costs, supply, demand) {
  let html = '<div class="step-container">';

  // Step description
  html += `<div class="step-description"><p>${step.description}</p></div>`;

  // Allocation table with remaining values
  html += displayAllocationTable(
    step.allocation,
    costs,
    supply,
    demand,
    step.selectedCell,
    "Current Allocation",
    step.remainingSupply,
    step.remainingDemand
  );

  // Show penalties for VAM
  if (step.rowPenalties || step.colPenalties) {
    html += '<div class="penalties-box">';
    html += "<h4>📊 Penalty Calculation</h4>";

    if (step.rowPenalties) {
      html += '<div class="penalty-row"><strong>Row Penalties:</strong> ';
      step.rowPenalties.forEach((p, i) => {
        if (p !== null) {
          const isMax =
            step.maxRowPenalty !== undefined && p === step.maxRowPenalty;
          html += `<span class="penalty-badge ${isMax ? "max-penalty" : ""}">S${i + 1
            }: ${formatValue(p, currentDisplayMode === "fraction")}</span> `;
        }
      });
      html += "</div>";
    }

    if (step.colPenalties) {
      html += '<div class="penalty-row"><strong>Column Penalties:</strong> ';
      step.colPenalties.forEach((p, j) => {
        if (p !== null) {
          const isMax =
            step.maxColPenalty !== undefined && p === step.maxColPenalty;
          html += `<span class="penalty-badge ${isMax ? "max-penalty" : ""}">D${j + 1
            }: ${formatValue(p, currentDisplayMode === "fraction")}</span> `;
        }
      });
      html += "</div>";
    }

    html += "</div>";
  }

  html += "</div>";

  return html;
}

/**
 * Display MODI table with u, v values and opportunity costs - Enhanced
 */
function displayMODITable(
  allocation,
  costs,
  u,
  v,
  opportunityCosts = null,
  title = "MODI Table",
  enterRow = -1,
  enterCol = -1
) {
  const m = allocation.length;
  const n = allocation[0].length;

  let html = `<h4>${title}</h4>`;
  html += '<div class="table-wrapper"><table class="modi-table">';

  // Header with v values
  html += "<thead><tr><th>u \\ v</th>";
  for (let j = 0; j < n; j++) {
    html += `<th>D${j + 1}<br><span class="modi-value">v${j + 1}=${v[j] !== null ? formatValue(v[j], currentDisplayMode === "fraction") : "?"
      }</span></th>`;
  }
  html += "</tr></thead><tbody>";

  // Rows with u values
  for (let i = 0; i < m; i++) {
    html += `<tr><th>S${i + 1}<br><span class="modi-value">u${i + 1}=${u[i] !== null ? formatValue(u[i], currentDisplayMode === "fraction") : "?"
      }</span></th>`;

    for (let j = 0; j < n; j++) {
      let cellClass = "";
      let content = "";
      let oppCostDisplay = "";

      if (allocation[i][j] > 0 && allocation[i][j] < 0.001) {
        content = "ε";
        cellClass = "allocated-cell epsilon-cell";
      } else if (allocation[i][j] > 0) {
        content = formatValue(
          allocation[i][j],
          currentDisplayMode === "fraction"
        );
        cellClass = "allocated-cell";
      } else {
        content = "-";
        // Show opportunity cost for non-allocated cells
        if (opportunityCosts && opportunityCosts[i][j] !== null) {
          const oppCost = opportunityCosts[i][j];
          if (oppCost < -0.001) {
            cellClass = "improving-cell";
          }
          oppCostDisplay = `<div class="opp-cost ${oppCost < -0.001 ? "negative" : "positive"
            }">Δ=${formatValue(
              oppCost,
              currentDisplayMode === "fraction"
            )}</div>`;
        }
      }

      // Highlight entering cell
      if (i === enterRow && j === enterCol) {
        cellClass = "entering-cell";
      }

      html += `<td class="${cellClass}">
        <div class="cell-allocation">${content}</div>
        <div class="cell-cost">c=${costs[i][j]}</div>
        ${oppCostDisplay}
      </td>`;
    }

    html += "</tr>";
  }

  html += "</tbody></table></div>";

  return html;
}

/**
 * Display closed loop visualization - Enhanced
 */
function displayClosedLoop(loop, allocation, costs) {
  if (!loop || loop.length === 0) return "";

  let html = '<div class="loop-visualization">';
  html += "<h4>🔄 Closed Loop Path</h4>";
  html += '<div class="loop-path">';

  loop.forEach((cell, index) => {
    const [r, c] = cell;
    const sign = index % 2 === 0 ? "+" : "-";
    const signClass = index % 2 === 0 ? "loop-plus" : "loop-minus";
    const value = allocation[r][c];

    html += `<span class="loop-cell ${signClass}">
      (S${r + 1}, D${c + 1})<br>
      <small>${sign} ${value > 0 && value < 0.001
        ? "ε"
        : formatValue(value, currentDisplayMode === "fraction")
      }</small>
    </span>`;

    if (index < loop.length - 1) {
      html += '<span class="loop-arrow">→</span>';
    }
  });

  html += "</div></div>";

  return html;
}

/**
 * Display final solution summary - Enhanced
 */
function displayFinalSolution(allocation, costs, supply, demand, method) {
  const totalCost = calculateTotalCost(allocation, costs);
  const allocatedCells = getAllocatedCells(allocation);

  let html = '<div class="info-box success">';
  html += `<h3>Final Solution - ${method}</h3>`;

  html += `<div class="cost-display">Total Cost: ${formatValue(
    totalCost,
    currentDisplayMode === "fraction"
  )}</div>`;

  html += '<div class="allocation-display">';
  allocatedCells.forEach((cell) => {
    if (cell.value >= 0.001) {
      // Skip epsilon allocations in final display
      const cost = costs[cell.row][cell.col];
      const itemCost = cell.value * cost;

      html += '<div class="allocation-item">';
      html += `<span class="allocation-route">S${cell.row + 1} → D${cell.col + 1
        }</span>`;
      html += `<span class="allocation-amount">${formatValue(
        cell.value,
        currentDisplayMode === "fraction"
      )} units</span>`;
      html += `<span class="allocation-cost">@ ${cost} = ${formatValue(
        itemCost,
        currentDisplayMode === "fraction"
      )}</span>`;
      html += "</div>";
    }
  });
  html += "</div>";

  html += "</div>";

  // Final allocation table
  html += displayAllocationTable(
    allocation,
    costs,
    supply,
    demand,
    null,
    "Optimal Allocation Matrix"
  );

  return html;
}

/**
 * Display all steps with navigation - Enhanced version with auto-play
 */
function displayAllSteps(steps, costs, supply, demand, container) {
  const containerId = 'initial-step-controller';
  let stepContentDiv = null;

  const stepTypeLabels = {
    intro: "📚 Introduction",
    allocation: "📦 Allocation",
    summary: "📊 Summary",
  };

  function getStepTypeLabel(stepIndex) {
    const step = steps[stepIndex];
    return stepTypeLabels[step.stepType] || "Step";
  }

  function renderStepContent(stepIndex) {
    const step = steps[stepIndex];
    let html = "";

    // Step header with type badge
    html += `<div class="step-header">
      <span class="step-counter">Step ${stepIndex + 1} of ${steps.length}</span>
      <span class="step-type-badge">${getStepTypeLabel(stepIndex)}</span>
    </div>`;

    // Step content
    html += displayStep(step, costs, supply, demand);

    // Running total for allocation steps
    if (step.stepType === "allocation" || step.stepType === "summary") {
      const runningCost = calculateTotalCost(step.allocation, costs);
      html += `<div class="running-total">Running Total Cost: <strong>${formatValue(
        runningCost,
        getDisplayMode() === "fraction"
      )}</strong></div>`;
    }

    return html;
  }

  function onStepChange(newStepIndex) {
    if (stepContentDiv) {
      stepContentDiv.innerHTML = renderStepContent(newStepIndex);
    }
  }

  // Create controller
  const controller = createStepController(containerId, steps.length, onStepChange, getStepTypeLabel);

  // Initial render
  let html = controller.render();
  html += '<div id="initial-step-content"></div>';
  container.innerHTML = html;

  // Get content div and render initial content
  stepContentDiv = document.getElementById('initial-step-content');
  if (stepContentDiv) {
    stepContentDiv.innerHTML = renderStepContent(0);
  }

  // Attach controller listeners
  controller.attachListeners();
}

/**
 * Display MODI steps with navigation - Enhanced version with auto-play
 */
function displayMODISteps(modiSteps, costs, supply, demand, container) {
  const containerId = 'modi-step-controller';
  let stepContentDiv = null;

  const stepTypeLabels = {
    intro: "📚 Introduction",
    degeneracy: "⚠️ Degeneracy",
    modi_uv: "📐 U & V Calculation",
    improving_cell: "🔍 Optimality Check",
    closed_loop: "🔄 Loop Formation",
    improved: "✓ Improvement",
    optimal: "🏆 Optimal",
    error: "❌ Error",
    warning: "⚠️ Warning",
  };

  function getStepTypeLabel(stepIndex) {
    const step = modiSteps[stepIndex];
    return stepTypeLabels[step.type] || step.type;
  }

  function renderStepContent(stepIndex) {
    const step = modiSteps[stepIndex];
    let html = "";

    // Step header
    html += `<div class="step-header">
      <span class="step-counter">MODI Step ${stepIndex + 1} of ${modiSteps.length}</span>
      <span class="step-type-badge">${getStepTypeLabel(stepIndex)}</span>
    </div>`;

    // Step description
    html += `<div class="step-description"><p>${step.description}</p></div>`;

    // Step content based on type
    if (step.type === "intro") {
      html += displayAllocationTable(
        step.allocation,
        costs,
        supply,
        demand,
        null,
        "Initial Allocation for MODI"
      );
    } else if (step.type === "degeneracy") {
      html += displayAllocationTable(
        step.allocation,
        costs,
        supply,
        demand,
        null,
        "After Degeneracy Resolution (ε added)"
      );
    } else if (step.type === "modi_uv") {
      // Enhanced UV display with calculation steps if available
      if (step.calculationSteps) {
        html += displayUVCalculationDetails(step.u, step.v, step.calculationSteps);
      }
      html += displayMODITable(
        step.allocation,
        costs,
        step.u,
        step.v,
        null,
        "Allocation with U and V Values"
      );
    } else if (step.type === "improving_cell") {
      html += displayMODITable(
        step.allocation,
        costs,
        step.u || [],
        step.v || [],
        step.opportunityCosts,
        "Opportunity Costs (Δᵢⱼ = cᵢⱼ - uᵢ - vⱼ)",
        step.enterRow,
        step.enterCol
      );
    } else if (step.type === "closed_loop") {
      // Use enhanced loop visualization
      html += displayClosedLoopEnhanced(step.loop, step.allocation, costs);
      html += displayAllocationTable(
        step.allocation,
        costs,
        supply,
        demand,
        null,
        "Before Reallocation"
      );
    } else if (step.type === "improved") {
      html += displayAllocationTable(
        step.allocation,
        costs,
        supply,
        demand,
        null,
        "After Reallocation"
      );
      // Show the improvement amount
      const totalCost = calculateTotalCost(step.allocation, costs);
      html += `<div class="running-total">Current Total Cost: <strong>${formatValue(
        totalCost,
        getDisplayMode() === "fraction"
      )}</strong></div>`;
    } else if (step.type === "optimal") {
      html += displayMODITable(
        step.allocation,
        costs,
        step.u,
        step.v,
        step.opportunityCosts,
        "Final MODI Table - All Δ ≥ 0"
      );
      html += '<div class="optimal-banner">';
      html += "<h4>🏆 OPTIMAL SOLUTION ACHIEVED!</h4>";
      html += "<p>All opportunity costs are non-negative (Δᵢⱼ ≥ 0).</p>";
      html += "<p>No further improvement is possible. This is the minimum cost solution.</p>";
      html += "</div>";
    } else if (step.type === "error" || step.type === "warning") {
      html += displayAllocationTable(
        step.allocation,
        costs,
        supply,
        demand,
        null,
        "Current Allocation"
      );
    }

    return html;
  }

  function onStepChange(newStepIndex) {
    if (stepContentDiv) {
      stepContentDiv.innerHTML = renderStepContent(newStepIndex);
    }
  }

  // Create controller
  const controller = createStepController(containerId, modiSteps.length, onStepChange, getStepTypeLabel);

  // Initial render
  let html = controller.render();
  html += '<div id="modi-step-content"></div>';
  container.innerHTML = html;

  // Get content div and render initial content
  stepContentDiv = document.getElementById('modi-step-content');
  if (stepContentDiv) {
    stepContentDiv.innerHTML = renderStepContent(0);
  }

  // Attach controller listeners
  controller.attachListeners();
}

/**
 * Toggle display mode between decimal and fraction
 */
function toggleDisplayMode() {
  currentDisplayMode =
    currentDisplayMode === "decimal" ? "fraction" : "decimal";
  return currentDisplayMode;
}

/**
 * Get current display mode
 */
function getDisplayMode() {
  return currentDisplayMode;
}
