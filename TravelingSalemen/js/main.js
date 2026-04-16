/**
 * Main UI Controller for TSP Solver
 */

document.addEventListener("DOMContentLoaded", () => {
  // DOM Elements
  const els = {
    matrixSize: document.getElementById("matrix-size"),
    decreaseSize: document.getElementById("decrease-size"),
    increaseSize: document.getElementById("increase-size"),
    startCity: document.getElementById("start-city"),
    matrixInput: document.getElementById("matrix-input"),
    loadExampleBtn: document.getElementById("load-example-btn"),
    randomBtn: document.getElementById("random-btn"),
    clearBtn: document.getElementById("clear-btn"),
    solveBtn: document.getElementById("solve-btn"),
    visualizationSection: document.getElementById("visualization-section"),
    problemSummaryContent: document.getElementById("problem-summary-content"),
    stepTitle: document.getElementById("step-title"),
    stepDescription: document.getElementById("step-description"),
    graphVisual: document.getElementById("graph-visual"),
    treeVisual: document.getElementById("tree-visual"),
    dpTableContent: document.getElementById("dp-table-content"),
    solutionContainer: document.getElementById("solution-container"),
    solutionDetails: document.getElementById("solution-details"),
    prevStepBtn: document.getElementById("prev-step-btn"),
    nextStepBtn: document.getElementById("next-step-btn"),
    stepIndicator: document.getElementById("step-indicator"),
    autoSolveBtn: document.getElementById("auto-solve-btn"),
    skipToEndBtn: document.getElementById("skip-to-end-btn"),
  };

  let currentSize = 4;
  let cityLabels = ["A", "B", "C", "D"];
  let solver = null;
  let currentStep = 0;
  let autoSolveInterval = null;

  // Event Listeners
  els.decreaseSize.addEventListener("click", () => changeSize(-1));
  els.increaseSize.addEventListener("click", () => changeSize(1));
  els.loadExampleBtn.addEventListener("click", loadExample);
  els.randomBtn.addEventListener("click", loadRandom);
  els.clearBtn.addEventListener("click", clearMatrix);
  els.solveBtn.addEventListener("click", solve);
  els.prevStepBtn.addEventListener("click", () => navigateStep(-1));
  els.nextStepBtn.addEventListener("click", () => navigateStep(1));
  els.autoSolveBtn.addEventListener("click", toggleAutoSolve);
  els.skipToEndBtn.addEventListener("click", skipToEnd);

  // Initialize matrix
  initMatrix();

  /**
   * Initialize the matrix input grid
   */
  function initMatrix() {
    updateCityLabels();
    renderMatrix();
    updateStartCityOptions();
  }

  /**
   * Update city labels based on size
   */
  function updateCityLabels() {
    cityLabels = [];
    for (let i = 0; i < currentSize; i++) {
      cityLabels.push(String.fromCharCode(65 + i));
    }
  }

  /**
   * Render the matrix input grid
   */
  function renderMatrix(values = null) {
    let html = "";

    // Header row
    html += '<div class="matrix-header">';
    for (const label of cityLabels) {
      html += `<div class="matrix-header-cell">${label}</div>`;
    }
    html += "</div>";

    // Data rows
    for (let i = 0; i < currentSize; i++) {
      html += '<div class="matrix-row">';
      html += `<div class="matrix-row-label">${cityLabels[i]}</div>`;

      for (let j = 0; j < currentSize; j++) {
        const isDiagonal = i === j;
        const value = values ? values[i][j] : isDiagonal ? "0" : "";
        const displayValue = value === Infinity ? "∞" : value;

        html += `<input type="text" class="matrix-cell ${
          isDiagonal ? "diagonal" : ""
        }" 
                  data-row="${i}" data-col="${j}" 
                  value="${displayValue}" 
                  ${isDiagonal ? "readonly" : ""} />`;
      }
      html += "</div>";
    }

    els.matrixInput.innerHTML = html;
  }

  /**
   * Update start city dropdown options
   */
  function updateStartCityOptions() {
    els.startCity.innerHTML = "";
    for (const label of cityLabels) {
      const option = document.createElement("option");
      option.value = label;
      option.textContent = label;
      els.startCity.appendChild(option);
    }
  }

  /**
   * Change matrix size
   */
  function changeSize(delta) {
    const newSize = currentSize + delta;
    if (newSize >= 3 && newSize <= 8) {
      currentSize = newSize;
      els.matrixSize.textContent = currentSize;
      updateCityLabels();
      renderMatrix();
      updateStartCityOptions();
      els.visualizationSection.classList.add("hidden");
      stopAutoSolve();
    }
  }

  /**
   * Load example problem
   */
  function loadExample() {
    const example = TSPSolver.getExampleProblem();
    currentSize = example.size;
    cityLabels = example.labels;

    els.matrixSize.textContent = currentSize;
    updateStartCityOptions();
    renderMatrix(example.matrix);
    els.startCity.value = cityLabels[example.startCity];

    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Load random problem
   */
  function loadRandom() {
    const random = TSPSolver.generateRandomProblem(currentSize);
    cityLabels = random.labels;

    renderMatrix(random.matrix);
    els.startCity.value = cityLabels[random.startCity];

    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Clear the matrix
   */
  function clearMatrix() {
    renderMatrix();
    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Get matrix values from inputs
   */
  function getMatrixValues() {
    const matrix = [];
    const inputs = els.matrixInput.querySelectorAll(".matrix-cell");

    for (let i = 0; i < currentSize; i++) {
      const row = [];
      for (let j = 0; j < currentSize; j++) {
        const input = els.matrixInput.querySelector(
          `[data-row="${i}"][data-col="${j}"]`
        );
        const val = input.value.trim();

        if (
          val === "" ||
          val === "∞" ||
          val.toUpperCase() === "M" ||
          val === "INF"
        ) {
          row.push(Infinity);
        } else {
          row.push(parseInt(val) || 0);
        }
      }
      matrix.push(row);
    }

    return matrix;
  }

  /**
   * Solve the TSP
   */
  function solve() {
    stopAutoSolve();

    const matrix = getMatrixValues();
    const startCityIndex = cityLabels.indexOf(els.startCity.value);

    try {
      solver = new TSPSolver(matrix, cityLabels, startCityIndex);
      solver.solve();

      currentStep = 0;

      // Show visualization
      els.visualizationSection.classList.remove("hidden");
      els.visualizationSection.scrollIntoView({ behavior: "smooth" });

      // Render problem summary
      renderProblemSummary();

      // Render city graph
      renderCityGraph();

      // Render first step
      renderStep(currentStep);
      updateStepIndicator();
    } catch (error) {
      console.error(error);
      alert("Error solving TSP. Please check your input.");
    }
  }

  /**
   * Render problem summary
   */
  function renderProblemSummary() {
    let html = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 1rem;">
        <div>
          <strong>Cities:</strong> ${solver.n}
        </div>
        <div>
          <strong>Start:</strong> ${cityLabels[solver.startCity]}
        </div>
        <div>
          <strong>Possible Tours:</strong> ${factorial(solver.n - 1)}
        </div>
      </div>
    `;
    els.problemSummaryContent.innerHTML = html;
  }

  /**
   * Render city graph visualization
   */
  function renderCityGraph() {
    const n = solver.n;
    const width = 500;
    const height = 300;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 60;

    // Calculate node positions in a circle
    const positions = [];
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      positions.push({
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      });
    }

    let svg = `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:500px;height:300px;margin:0 auto;">`;

    // Draw edges
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const cost1 = solver.dist[i][j];
        const cost2 = solver.dist[j][i];

        if (cost1 !== Infinity || cost2 !== Infinity) {
          const midX = (positions[i].x + positions[j].x) / 2;
          const midY = (positions[i].y + positions[j].y) / 2;

          // Offset for bidirectional edges
          const dx = positions[j].x - positions[i].x;
          const dy = positions[j].y - positions[i].y;
          const len = Math.sqrt(dx * dx + dy * dy);
          const offsetX = (-dy / len) * 8;
          const offsetY = (dx / len) * 8;

          svg += `<line x1="${positions[i].x}" y1="${positions[i].y}" 
                        x2="${positions[j].x}" y2="${positions[j].y}" 
                        stroke="rgba(148, 163, 184, 0.3)" stroke-width="1"/>`;

          // Show costs
          if (cost1 !== Infinity) {
            svg += `<text x="${midX + offsetX}" y="${midY + offsetY - 5}" 
                          fill="#94a3b8" font-size="10" text-anchor="middle">${cost1}</text>`;
          }
        }
      }
    }

    // Draw nodes
    for (let i = 0; i < n; i++) {
      const isStart = i === solver.startCity;
      const fillColor = isStart
        ? "rgba(245, 158, 11, 0.3)"
        : "rgba(59, 130, 246, 0.3)";
      const strokeColor = isStart ? "#f59e0b" : "#3b82f6";

      svg += `<circle cx="${positions[i].x}" cy="${positions[i].y}" r="25" 
                      fill="${fillColor}" stroke="${strokeColor}" stroke-width="2"/>`;
      svg += `<text x="${positions[i].x}" y="${positions[i].y + 5}" 
                    fill="#f1f5f9" font-size="14" font-weight="600" text-anchor="middle">
                    ${cityLabels[i]}</text>`;
    }

    svg += "</svg>";
    els.graphVisual.innerHTML = svg;
  }

  /**
   * Render a specific step
   */
  function renderStep(stepIndex) {
    if (!solver || stepIndex < 0 || stepIndex >= solver.steps.length) return;

    const step = solver.steps[stepIndex];

    // Update step explanation
    els.stepTitle.textContent = step.title;
    els.stepDescription.innerHTML = step.description;

    // Render tree visualization
    renderTree(step);

    // Render DP calculations if applicable
    renderDPTable(step);

    // Show solution at the end
    if (step.type === "solution") {
      els.solutionContainer.classList.remove("hidden");
      els.solutionDetails.innerHTML = step.description;
      highlightOptimalTour(step.solution);
    } else {
      els.solutionContainer.classList.add("hidden");
    }

    updateNavigationButtons();
  }

  /**
   * Render the branch & bound tree
   */
  function renderTree(step) {
    const nodes = solver.treeNodes;
    const edges = solver.treeEdges;

    if (nodes.length === 0) {
      els.treeVisual.innerHTML =
        '<p style="text-align: center; color: var(--text-muted);">Tree will be built as we explore...</p>';
      return;
    }

    // Calculate tree layout
    const levelNodes = {};
    let maxLevel = 0;

    for (const node of nodes) {
      if (!levelNodes[node.level]) levelNodes[node.level] = [];
      levelNodes[node.level].push(node);
      maxLevel = Math.max(maxLevel, node.level);
    }

    const nodeWidth = 60;
    const nodeHeight = 80;
    const levelHeight = 100;

    // Calculate width needed
    let maxNodesInLevel = 0;
    for (const level in levelNodes) {
      maxNodesInLevel = Math.max(maxNodesInLevel, levelNodes[level].length);
    }

    const svgWidth = Math.max(800, maxNodesInLevel * nodeWidth + 100);
    const svgHeight = (maxLevel + 1) * levelHeight + 100;

    // Calculate x positions for each node
    const nodePositions = {};

    for (let level = 0; level <= maxLevel; level++) {
      const nodesAtLevel = levelNodes[level] || [];
      const totalWidth = nodesAtLevel.length * nodeWidth;
      const startX = (svgWidth - totalWidth) / 2 + nodeWidth / 2;

      nodesAtLevel.forEach((node, index) => {
        nodePositions[node.id] = {
          x: startX + index * nodeWidth,
          y: 50 + level * levelHeight,
        };
      });
    }

    let svg = `<svg class="tree-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" 
                   style="display:block;min-width:${svgWidth}px;height:${svgHeight}px;">`;

    // Draw edges
    for (const edge of edges) {
      const fromPos = nodePositions[edge.from];
      const toPos = nodePositions[edge.to];

      if (fromPos && toPos) {
        const edgeClass = edge.isOptimal ? "tree-edge optimal" : "tree-edge";
        svg += `<line class="${edgeClass}" 
                      x1="${fromPos.x}" y1="${fromPos.y + 20}" 
                      x2="${toPos.x}" y2="${toPos.y - 20}"/>`;

        // Edge label (cost)
        const midX = (fromPos.x + toPos.x) / 2;
        const midY = (fromPos.y + toPos.y) / 2;
        svg += `<text class="tree-edge-label" x="${midX + 10}" y="${midY}">${
          edge.cost
        }</text>`;
      }
    }

    // Draw nodes
    for (const node of nodes) {
      const pos = nodePositions[node.id];
      if (!pos) continue;

      let nodeClass = "tree-node";
      if (step.treeHighlight && step.treeHighlight.includes(node.id)) {
        nodeClass += " optimal";
      } else if (node.isOptimal) {
        nodeClass += " optimal";
      } else if (node.isPruned) {
        nodeClass += " pruned";
      }

      svg += `<g class="${nodeClass}" transform="translate(${pos.x}, ${pos.y})">`;
      svg += `<circle r="20"/>`;
      svg += `<text y="5">${node.city}</text>`;

      // Show cumulative cost
      if (node.level > 0) {
        svg += `<text class="cost-label" y="35">${node.cost}</text>`;
      }

      svg += "</g>";
    }

    svg += "</svg>";

    // Add legend
    svg += `
      <div class="legend">
        <div class="legend-item">
          <div class="legend-color current"></div>
          <span>Current</span>
        </div>
        <div class="legend-item">
          <div class="legend-color optimal"></div>
          <span>Optimal Path</span>
        </div>
      </div>
    `;

    els.treeVisual.innerHTML = svg;
  }

  /**
   * Render DP table/calculations
   */
  function renderDPTable(step) {
    if (step.type === "init" || step.type === "formula") {
      els.dpTableContent.innerHTML =
        '<p style="text-align: center; color: var(--text-muted);">DP calculations will appear as we compute...</p>';
      return;
    }

    if (step.currentCalc) {
      const calc = step.currentCalc;
      let html = `
        <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); 
                    border-radius: 8px; padding: 1rem; margin-bottom: 1rem;">
          <p><strong>Current Calculation:</strong></p>
          <p>State: f(${cityLabels[calc.city]}, visited set)</p>
          <p>Previous city: ${cityLabels[calc.prevCity]}</p>
          <p>Cost: <strong style="color: var(--accent-color);">${
            calc.cost
          }</strong></p>
        </div>
      `;
      els.dpTableContent.innerHTML = html;
    }
  }

  /**
   * Highlight optimal tour in graph
   */
  function highlightOptimalTour(solution) {
    // Re-render graph with optimal path highlighted
    const n = solver.n;
    const width = 500;
    const height = 300;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 60;

    const positions = [];
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      positions.push({
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      });
    }

    let svg = `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:500px;height:300px;margin:0 auto;">`;

    // Draw all edges (faded)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        svg += `<line x1="${positions[i].x}" y1="${positions[i].y}" 
                      x2="${positions[j].x}" y2="${positions[j].y}" 
                      stroke="rgba(148, 163, 184, 0.2)" stroke-width="1"/>`;
      }
    }

    // Draw optimal path
    for (let i = 0; i < solution.tour.length - 1; i++) {
      const from = solution.tour[i];
      const to = solution.tour[i + 1];

      svg += `<line x1="${positions[from].x}" y1="${positions[from].y}" 
                    x2="${positions[to].x}" y2="${positions[to].y}" 
                    stroke="#10b981" stroke-width="3"/>`;

      // Arrow direction
      const midX = (positions[from].x + positions[to].x) / 2;
      const midY = (positions[from].y + positions[to].y) / 2;
      const cost = solver.dist[from][to];

      svg += `<text x="${midX}" y="${midY - 10}" fill="#10b981" font-size="12" 
                    font-weight="600" text-anchor="middle">${cost}</text>`;
    }

    // Draw nodes
    for (let i = 0; i < n; i++) {
      const isStart = i === solver.startCity;
      const isInTour = solution.tour.includes(i);

      const fillColor = isStart
        ? "rgba(245, 158, 11, 0.4)"
        : isInTour
        ? "rgba(16, 185, 129, 0.3)"
        : "rgba(59, 130, 246, 0.3)";
      const strokeColor = isStart
        ? "#f59e0b"
        : isInTour
        ? "#10b981"
        : "#3b82f6";

      svg += `<circle cx="${positions[i].x}" cy="${positions[i].y}" r="25" 
                      fill="${fillColor}" stroke="${strokeColor}" stroke-width="3"/>`;
      svg += `<text x="${positions[i].x}" y="${positions[i].y + 5}" 
                    fill="#f1f5f9" font-size="14" font-weight="600" text-anchor="middle">
                    ${cityLabels[i]}</text>`;
    }

    svg += "</svg>";
    els.graphVisual.innerHTML = svg;
  }

  /**
   * Navigate steps
   */
  function navigateStep(delta) {
    const newStep = currentStep + delta;
    if (newStep >= 0 && newStep < solver.steps.length) {
      currentStep = newStep;
      renderStep(currentStep);
      updateStepIndicator();
    }
  }

  /**
   * Update step indicator
   */
  function updateStepIndicator() {
    els.stepIndicator.textContent = `Step ${currentStep + 1} / ${
      solver.steps.length
    }`;
  }

  /**
   * Update navigation buttons
   */
  function updateNavigationButtons() {
    els.prevStepBtn.disabled = currentStep === 0;
    els.nextStepBtn.disabled = currentStep === solver.steps.length - 1;
  }

  /**
   * Toggle auto solve
   */
  function toggleAutoSolve() {
    if (autoSolveInterval) {
      stopAutoSolve();
    } else {
      startAutoSolve();
    }
  }

  /**
   * Start auto solve
   */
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
    }, 1500);
  }

  /**
   * Stop auto solve
   */
  function stopAutoSolve() {
    if (autoSolveInterval) {
      clearInterval(autoSolveInterval);
      autoSolveInterval = null;
    }
    els.autoSolveBtn.textContent = "▶ Auto Solve";
    els.autoSolveBtn.classList.remove("secondary");
    els.autoSolveBtn.classList.add("accent");
  }

  /**
   * Skip to end
   */
  function skipToEnd() {
    stopAutoSolve();
    currentStep = solver.steps.length - 1;
    renderStep(currentStep);
    updateStepIndicator();
  }

  /**
   * Helper: Calculate factorial
   */
  function factorial(n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
  }

  // Load example on start
  loadExample();
});
