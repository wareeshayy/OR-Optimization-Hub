/**
 * Main UI Controller for Shortest Path Problem
 */

document.addEventListener("DOMContentLoaded", () => {
  // DOM Elements
  const els = {
    stagesContainer: document.getElementById("stages-container"),
    addStageBtn: document.getElementById("add-stage-btn"),
    removeStageBtn: document.getElementById("remove-stage-btn"),
    loadExampleBtn: document.getElementById("load-example-btn"),
    randomBtn: document.getElementById("random-btn"),
    clearBtn: document.getElementById("clear-btn"),
    solveBtn: document.getElementById("solve-btn"),
    visualizationSection: document.getElementById("visualization-section"),
    problemSummaryContent: document.getElementById("problem-summary-content"),
    stepTitle: document.getElementById("step-title"),
    stepDescription: document.getElementById("step-description"),
    networkGraph: document.getElementById("network-graph"),
    dpTableContent: document.getElementById("dp-table-content"),
    calculationBox: document.getElementById("calculation-box"),
    calculationContent: document.getElementById("calculation-content"),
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
  let stageCount = 5;

  // Event Listeners
  els.addStageBtn.addEventListener("click", addStage);
  els.removeStageBtn.addEventListener("click", removeStage);
  els.loadExampleBtn.addEventListener("click", loadExample);
  els.randomBtn.addEventListener("click", loadRandom);
  els.clearBtn.addEventListener("click", clearInputs);
  els.solveBtn.addEventListener("click", solve);
  els.prevStepBtn.addEventListener("click", () => navigateStep(-1));
  els.nextStepBtn.addEventListener("click", () => navigateStep(1));
  els.autoSolveBtn.addEventListener("click", toggleAutoSolve);
  els.skipToEndBtn.addEventListener("click", skipToEnd);

  /**
   * Add a new stage
   */
  function addStage() {
    // Find destination stage and insert before it
    const destStage = els.stagesContainer.querySelector(
      ".stage-input-group.destination"
    );
    const prevStageNum = stageCount - 1;

    // Update destination stage number
    const destStageNum = stageCount + 1;
    destStage.dataset.stage = destStageNum;
    destStage.querySelector(
      ".stage-header h4"
    ).textContent = `Stage ${destStageNum} (Destination)`;
    destStage.querySelector(".stage-badge").textContent = `x₍${destStageNum}₎`;

    // Create new intermediate stage
    const newStage = document.createElement("div");
    newStage.className = "stage-input-group";
    newStage.dataset.stage = stageCount;
    newStage.innerHTML = `
      <div class="stage-header">
        <h4>Stage ${stageCount}</h4>
        <span class="stage-badge">x₍${stageCount}₎</span>
      </div>
      <div class="nodes-input">
        <label>Stage ${stageCount} Nodes (comma separated):</label>
        <input type="text" class="stage-nodes" placeholder="e.g., H, I" value="" />
      </div>
      <div class="edges-input">
        <label>Edges from Stage ${stageCount} to Stage ${destStageNum}:</label>
        <textarea class="stage-edges" placeholder="e.g., H-G:5, I-G:8"></textarea>
      </div>
    `;

    els.stagesContainer.insertBefore(newStage, destStage);
    stageCount++;

    // Update previous stage's edge label
    updateEdgeLabels();
  }

  /**
   * Remove the last intermediate stage
   */
  function removeStage() {
    const stages = els.stagesContainer.querySelectorAll(
      ".stage-input-group:not(.destination)"
    );
    if (stages.length > 2) {
      // Remove the last non-destination stage
      const lastStage = stages[stages.length - 1];
      els.stagesContainer.removeChild(lastStage);
      stageCount--;

      // Update destination stage number
      const destStage = els.stagesContainer.querySelector(
        ".stage-input-group.destination"
      );
      destStage.dataset.stage = stageCount;
      destStage.querySelector(
        ".stage-header h4"
      ).textContent = `Stage ${stageCount} (Destination)`;
      destStage.querySelector(".stage-badge").textContent = `x₍${stageCount}₎`;

      updateEdgeLabels();
    }
  }

  /**
   * Update edge labels after stage changes
   */
  function updateEdgeLabels() {
    const stages = els.stagesContainer.querySelectorAll(".stage-input-group");
    stages.forEach((stage, index) => {
      const stageNum = index + 1;
      stage.dataset.stage = stageNum;

      const header = stage.querySelector(".stage-header h4");
      const badge = stage.querySelector(".stage-badge");
      const edgeLabel = stage.querySelector(".edges-input label");

      if (stage.classList.contains("destination")) {
        header.textContent = `Stage ${stageNum} (Destination)`;
        badge.textContent = `x₍${stageNum}₎`;
      } else {
        if (index === 0) {
          header.textContent = `Stage ${stageNum} (Start → Stage ${
            stageNum + 1
          })`;
        } else {
          header.textContent = `Stage ${stageNum}`;
        }
        badge.textContent = `x₍${stageNum}₎`;
        if (edgeLabel) {
          edgeLabel.textContent = `Edges from Stage ${stageNum} to Stage ${
            stageNum + 1
          }:`;
        }
      }
    });
  }

  /**
   * Load example problem
   */
  function loadExample() {
    const example = ShortestPathSolver.getExampleProblem();

    // Clear and rebuild stages
    els.stagesContainer.innerHTML = "";
    stageCount = example.length;

    example.forEach((stageData, index) => {
      const stageNum = index + 1;
      const isLast = index === example.length - 1;
      const isFirst = index === 0;

      const stageDiv = document.createElement("div");
      stageDiv.className = "stage-input-group" + (isLast ? " destination" : "");
      stageDiv.dataset.stage = stageNum;

      let headerText = isFirst
        ? `Stage ${stageNum} (Start → Stage ${stageNum + 1})`
        : isLast
        ? `Stage ${stageNum} (Destination)`
        : `Stage ${stageNum}`;

      stageDiv.innerHTML = `
        <div class="stage-header">
          <h4>${headerText}</h4>
          <span class="stage-badge${
            isLast ? " destination" : ""
          }">x₍${stageNum}₎</span>
        </div>
        <div class="nodes-input">
          <label>${
            isLast
              ? "Destination Node:"
              : `Stage ${stageNum} Nodes (comma separated):`
          }</label>
          <input type="text" class="stage-nodes" value="${stageData.nodes}" />
        </div>
        ${
          !isLast
            ? `
        <div class="edges-input">
          <label>Edges from Stage ${stageNum} to Stage ${stageNum + 1}:</label>
          <textarea class="stage-edges">${stageData.edges}</textarea>
        </div>
        `
            : ""
        }
      `;

      els.stagesContainer.appendChild(stageDiv);
    });

    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Load random problem
   */
  function loadRandom() {
    const randomProblem = ShortestPathSolver.generateRandomProblem();

    // Clear and rebuild stages
    els.stagesContainer.innerHTML = "";
    stageCount = randomProblem.length;

    randomProblem.forEach((stageData, index) => {
      const stageNum = index + 1;
      const isLast = index === randomProblem.length - 1;
      const isFirst = index === 0;

      const stageDiv = document.createElement("div");
      stageDiv.className = "stage-input-group" + (isLast ? " destination" : "");
      stageDiv.dataset.stage = stageNum;

      let headerText = isFirst
        ? `Stage ${stageNum} (Start → Stage ${stageNum + 1})`
        : isLast
        ? `Stage ${stageNum} (Destination)`
        : `Stage ${stageNum}`;

      stageDiv.innerHTML = `
        <div class="stage-header">
          <h4>${headerText}</h4>
          <span class="stage-badge${
            isLast ? " destination" : ""
          }">x₍${stageNum}₎</span>
        </div>
        <div class="nodes-input">
          <label>${
            isLast
              ? "Destination Node:"
              : `Stage ${stageNum} Nodes (comma separated):`
          }</label>
          <input type="text" class="stage-nodes" value="${stageData.nodes}" />
        </div>
        ${
          !isLast
            ? `
        <div class="edges-input">
          <label>Edges from Stage ${stageNum} to Stage ${stageNum + 1}:</label>
          <textarea class="stage-edges">${stageData.edges}</textarea>
        </div>
        `
            : ""
        }
      `;

      els.stagesContainer.appendChild(stageDiv);
    });

    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Clear all inputs
   */
  function clearInputs() {
    // Reset to default 5 stages
    els.stagesContainer.innerHTML = `
      <div class="stage-input-group" data-stage="1">
        <div class="stage-header">
          <h4>Stage 1 (Start → Stage 2)</h4>
          <span class="stage-badge">x₍1₎</span>
        </div>
        <div class="nodes-input">
          <label>Stage 1 Nodes (comma separated):</label>
          <input type="text" class="stage-nodes" placeholder="e.g., A" value="" />
        </div>
        <div class="edges-input">
          <label>Edges from Stage 1 to Stage 2:</label>
          <textarea class="stage-edges" placeholder="e.g., A-B:17, A-C:19, A-D:18"></textarea>
        </div>
      </div>

      <div class="stage-input-group" data-stage="2">
        <div class="stage-header">
          <h4>Stage 2</h4>
          <span class="stage-badge">x₍2₎</span>
        </div>
        <div class="nodes-input">
          <label>Stage 2 Nodes (comma separated):</label>
          <input type="text" class="stage-nodes" placeholder="e.g., B, C, D, E" value="" />
        </div>
        <div class="edges-input">
          <label>Edges from Stage 2 to Stage 3:</label>
          <textarea class="stage-edges" placeholder="e.g., B-F:20, B-G:13, C-F:12"></textarea>
        </div>
      </div>

      <div class="stage-input-group" data-stage="3">
        <div class="stage-header">
          <h4>Stage 3</h4>
          <span class="stage-badge">x₍3₎</span>
        </div>
        <div class="nodes-input">
          <label>Stage 3 Nodes (comma separated):</label>
          <input type="text" class="stage-nodes" placeholder="e.g., F, G, H" value="" />
        </div>
        <div class="edges-input">
          <label>Edges from Stage 3 to Stage 4:</label>
          <textarea class="stage-edges" placeholder="e.g., F-I:10, F-J:12, G-I:15"></textarea>
        </div>
      </div>

      <div class="stage-input-group" data-stage="4">
        <div class="stage-header">
          <h4>Stage 4</h4>
          <span class="stage-badge">x₍4₎</span>
        </div>
        <div class="nodes-input">
          <label>Stage 4 Nodes (comma separated):</label>
          <input type="text" class="stage-nodes" placeholder="e.g., I, J, K" value="" />
        </div>
        <div class="edges-input">
          <label>Edges from Stage 4 to Stage 5 (Destination):</label>
          <textarea class="stage-edges" placeholder="e.g., I-L:9, J-L:8, K-L:7"></textarea>
        </div>
      </div>

      <div class="stage-input-group destination" data-stage="5">
        <div class="stage-header">
          <h4>Stage 5 (Destination)</h4>
          <span class="stage-badge destination">x₍5₎</span>
        </div>
        <div class="nodes-input">
          <label>Destination Node:</label>
          <input type="text" class="stage-nodes" placeholder="e.g., L" value="" />
        </div>
      </div>
    `;

    stageCount = 5;
    els.visualizationSection.classList.add("hidden");
    stopAutoSolve();
  }

  /**
   * Get stage inputs from DOM
   */
  function getStageInputs() {
    const stageGroups =
      els.stagesContainer.querySelectorAll(".stage-input-group");
    const inputs = [];

    stageGroups.forEach((group) => {
      const nodes = group.querySelector(".stage-nodes").value;
      const edgesTextarea = group.querySelector(".stage-edges");
      const edges = edgesTextarea ? edgesTextarea.value : "";
      inputs.push({ nodes, edges });
    });

    return inputs;
  }

  /**
   * Solve the shortest path problem
   */
  function solve() {
    stopAutoSolve();

    const stageInputs = getStageInputs();

    // Validate inputs
    let valid = true;
    stageInputs.forEach((input, index) => {
      if (!input.nodes.trim()) {
        valid = false;
      }
    });

    if (!valid) {
      alert("Please enter nodes for all stages.");
      return;
    }

    try {
      solver = ShortestPathSolver.parseInput(stageInputs);
      solver.solve();

      currentStep = 0;

      // Show visualization
      els.visualizationSection.classList.remove("hidden");
      els.visualizationSection.scrollIntoView({ behavior: "smooth" });

      // Render problem summary
      renderProblemSummary();

      // Render first step
      renderStep(currentStep);
      updateStepIndicator();
    } catch (error) {
      console.error(error);
      alert("Error parsing input. Please check the format.");
    }
  }

  /**
   * Render problem summary
   */
  function renderProblemSummary() {
    let html = `
      <div class="summary-item">
        <span class="label">Stages</span>
        <span class="value">${solver.numStages}</span>
      </div>
      <div class="summary-item">
        <span class="label">Total Nodes</span>
        <span class="value">${solver.allNodes.size}</span>
      </div>
      <div class="summary-item">
        <span class="label">Total Edges</span>
        <span class="value">${Object.keys(solver.edges).length}</span>
      </div>
      <div class="stages-summary">
    `;

    solver.stages.forEach((stage, i) => {
      const label =
        i === 0 ? " (Source)" : i === solver.stages.length - 1 ? " (Dest)" : "";
      html += `
        <div class="stage-badge-summary">
          <strong>Stage ${i + 1}${label}:</strong> ${stage.join(", ")}
        </div>
      `;
    });

    html += "</div>";
    els.problemSummaryContent.innerHTML = html;
  }

  /**
   * Render a specific step
   */
  function renderStep(stepIndex) {
    if (!solver || stepIndex < 0 || stepIndex >= solver.steps.length) return;

    const step = solver.steps[stepIndex];

    // Update step explanation
    els.stepTitle.innerHTML = step.title;
    els.stepDescription.innerHTML = step.description;

    // Render network graph
    renderNetworkGraph(step);

    // Render DP table
    renderDPTable(step);

    // Render calculation box if applicable
    renderCalculation(step);

    // Show solution at the end
    if (step.type === "solution") {
      els.solutionContainer.classList.remove("hidden");
      els.solutionDetails.innerHTML = step.description;
      renderOptimalPath(step.solution);
    } else {
      els.solutionContainer.classList.add("hidden");
    }

    updateNavigationButtons();
  }

  /**
   * Render the network graph as SVG
   */
  function renderNetworkGraph(step) {
    const stages = solver.stages;
    const edges = solver.edges;

    // Dimensions
    const width = 900;
    const height = 380;
    const marginX = 80;
    const marginY = 50;
    const stageWidth = (width - 2 * marginX) / (stages.length - 1);

    // Calculate node positions
    const nodePositions = {};
    stages.forEach((stage, stageIndex) => {
      const x = marginX + stageIndex * stageWidth;
      const stageHeight = height - 2 * marginY - 20;
      const nodeSpacing =
        stage.length > 1 ? stageHeight / (stage.length - 1) : 0;
      const startY = stage.length > 1 ? marginY + 20 : height / 2;

      stage.forEach((node, nodeIndex) => {
        const y = stage.length > 1 ? startY + nodeIndex * nodeSpacing : startY;
        nodePositions[node] = { x, y, stage: stageIndex };
      });
    });

    let svg = `<svg class="network-svg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:380px;display:block;background:rgba(0,0,0,0.1);border-radius:8px;">`;

    // Background rectangle
    svg += `<rect x="0" y="0" width="${width}" height="${height}" fill="rgba(15,23,42,0.3)" rx="8"/>`;

    // Draw stage labels first
    stages.forEach((stage, stageIndex) => {
      const x = marginX + stageIndex * stageWidth;
      svg += `<text x="${x}" y="18" fill="#94a3b8" font-size="13" text-anchor="middle" font-weight="500">Stage ${
        stageIndex + 1
      }</text>`;
    });

    // Track label positions to avoid overlap
    const labelPositions = [];

    // Draw edges
    Object.entries(edges).forEach(([edgeKey, cost], index) => {
      const [from, to] = edgeKey.split("-");
      if (nodePositions[from] && nodePositions[to]) {
        const fromPos = nodePositions[from];
        const toPos = nodePositions[to];

        // Determine edge style
        let strokeColor = "rgba(148, 163, 184, 0.5)";
        let strokeWidth = 2;

        if (step.highlightEdges && step.highlightEdges.includes(edgeKey)) {
          if (step.type === "solution" || step.type === "path_trace") {
            strokeColor = "#10b981";
            strokeWidth = 4;
          } else {
            strokeColor = "#f59e0b";
            strokeWidth = 3;
          }
        }

        // Draw edge line
        svg += `<line x1="${fromPos.x}" y1="${fromPos.y}" x2="${toPos.x}" y2="${toPos.y}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;

        // Calculate label position - offset from midpoint
        const midX = (fromPos.x + toPos.x) / 2;
        const midY = (fromPos.y + toPos.y) / 2;

        // Simple offset based on edge index to spread labels
        const offsetY = -15 - (index % 3) * 12;
        let labelX = midX;
        let labelY = midY + offsetY;

        // Ensure label stays within bounds
        if (labelY < 30) labelY = midY + 15;

        // Determine label color
        let labelColor = "#e2e8f0";
        if (step.highlightEdges && step.highlightEdges.includes(edgeKey)) {
          if (step.type === "solution" || step.type === "path_trace") {
            labelColor = "#10b981";
          } else {
            labelColor = "#f59e0b";
          }
        }

        // Draw label background and text
        svg += `<rect x="${labelX - 14}" y="${
          labelY - 9
        }" width="28" height="16" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>`;
        svg += `<text x="${labelX}" y="${
          labelY + 4
        }" fill="${labelColor}" font-size="11" font-weight="600" text-anchor="middle">${cost}</text>`;
      }
    });

    // Draw nodes
    Object.entries(nodePositions).forEach(([node, pos]) => {
      // Determine node style
      let fillColor = "rgba(59, 130, 246, 0.3)";
      let strokeColor = "#3b82f6";
      let strokeWidth = 2;

      if (pos.stage === 0) {
        fillColor = "rgba(245, 158, 11, 0.3)";
        strokeColor = "#f59e0b";
      } else if (pos.stage === stages.length - 1) {
        fillColor = "rgba(16, 185, 129, 0.3)";
        strokeColor = "#10b981";
      }

      if (step.highlightNodes && step.highlightNodes.includes(node)) {
        if (step.type === "solution" || step.type === "path_trace") {
          fillColor = "rgba(16, 185, 129, 0.3)";
          strokeColor = "#10b981";
          strokeWidth = 3;
        } else if (step.currentNode === node) {
          fillColor = "rgba(245, 158, 11, 0.3)";
          strokeColor = "#f59e0b";
          strokeWidth = 3;
        }
      }

      // Draw node circle
      svg += `<circle cx="${pos.x}" cy="${pos.y}" r="24" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;

      // Draw node label
      svg += `<text x="${pos.x}" y="${
        pos.y + 5
      }" fill="#f1f5f9" font-size="14" font-weight="600" text-anchor="middle">${node}</text>`;

      // Show f value if computed
      if (step.dpState && step.dpState[node] !== undefined) {
        const fValue = step.dpState[node].cost;
        const displayValue = fValue === Infinity ? "∞" : fValue;
        svg += `<text x="${pos.x}" y="${
          pos.y + 42
        }" fill="#10b981" font-size="11" text-anchor="middle">f=${displayValue}</text>`;
      }
    });

    svg += "</svg>";

    // Add legend
    svg += `
      <div class="legend">
        <div class="legend-item">
          <div class="legend-color" style="background:#f59e0b;"></div>
          <span>Current</span>
        </div>
        <div class="legend-item">
          <div class="legend-color" style="background:#10b981;"></div>
          <span>Optimal Path</span>
        </div>
      </div>
    `;

    els.networkGraph.innerHTML = svg;
  }

  /**
   * Render the DP table showing all stage results
   */
  function renderDPTable(step) {
    // If step has a stage table, render it
    if (step.stageTable) {
      renderStageTable(step.stageTable, step);
      return;
    }

    // Otherwise render current DP state summary
    if (!step.dpState || Object.keys(step.dpState).length === 0) {
      els.dpTableContent.innerHTML =
        '<p style="text-align: center; color: var(--text-muted);">DP table will be filled as we compute each stage...</p>';
      return;
    }

    let html = '<table class="dp-table">';
    html += "<thead><tr>";
    html += "<th>Node (x<sub>k</sub>)</th>";
    html += "<th>Stage</th>";
    html += "<th>f<sub>k</sub>(x<sub>k</sub>)</th>";
    html += "<th>x<sub>k</sub>* (Optimal Next)</th>";
    html += "</tr></thead>";
    html += "<tbody>";

    // Group by stages in reverse order
    for (
      let stageIndex = solver.stages.length - 1;
      stageIndex >= 0;
      stageIndex--
    ) {
      const stageNodes = solver.stages[stageIndex];

      stageNodes.forEach((node) => {
        if (step.dpState[node] !== undefined) {
          const data = step.dpState[node];
          const isOptimalPath =
            step.type === "solution" && solver.shortestPath.includes(node);
          const cellClass = isOptimalPath ? "optimal-path" : "";

          html += `<tr>`;
          html += `<td class="${cellClass}"><strong>${node}</strong></td>`;
          html += `<td class="${cellClass}">${stageIndex + 1}</td>`;
          html += `<td class="${cellClass}">${
            data.cost === Infinity ? "∞" : data.cost
          }</td>`;
          html += `<td class="${cellClass}">${data.nextNode || "-"}</td>`;
          html += "</tr>";
        }
      });
    }

    html += "</tbody></table>";
    els.dpTableContent.innerHTML = html;
  }

  /**
   * Render a detailed stage table (like the handwritten notes)
   */
  function renderStageTable(tableData, step) {
    const k = tableData.stageNum;
    const nextStageNodes = k < solver.numStages ? solver.stages[k] : [];

    let html = `<h4 style="color: var(--primary-color); margin-bottom: 1rem;">Stage ${k} Calculation Table</h4>`;

    // For destination stage, show simple table
    if (k === solver.numStages) {
      html += '<table class="dp-table stage-table">';
      html += "<thead><tr>";
      html += `<th>x<sub>${k}</sub></th>`;
      html += `<th>f<sub>${k}</sub>(x<sub>${k}</sub>)</th>`;
      html += `<th>x<sub>${k}</sub>*</th>`;
      html += "</tr></thead>";
      html += "<tbody>";
      tableData.rows.forEach((row) => {
        html += `<tr>`;
        html += `<td><strong>${row.node}</strong></td>`;
        html += `<td class="min-value"><strong>0</strong></td>`;
        html += `<td class="optimal-decision"><strong>-</strong></td>`;
        html += "</tr>";
      });
      html += "</tbody></table>";
      html += `
        <div style="margin-top: 1rem; font-size: 0.9rem; color: var(--text-muted);">
          <p>✓ Destination stage initialized: f<sub>${k}</sub>(${tableData.rows
        .map((r) => r.node)
        .join(", ")}) = 0</p>
        </div>
      `;
      els.dpTableContent.innerHTML = html;
      return;
    }

    html += '<table class="dp-table stage-table">';

    // Header row
    html += "<thead><tr>";
    html += `<th style="background: rgba(245, 158, 11, 0.2);">x<sub>${k}</sub></th>`;

    // Columns for each next node option with formula explanation
    nextStageNodes.forEach((nextNode) => {
      const fValue = solver.f[nextNode] ? solver.f[nextNode].cost : "?";
      html += `<th>x<sub>${
        k + 1
      }</sub> = ${nextNode}<br><small>d(x<sub>${k}</sub>,${nextNode}) + f<sub>${
        k + 1
      }</sub>(${nextNode})</small><br><small style="color: var(--accent-color);">[f<sub>${
        k + 1
      }</sub>(${nextNode}) = ${fValue}]</small></th>`;
    });

    html += `<th style="background: rgba(16, 185, 129, 0.2);">f<sub>${k}</sub>(x<sub>${k}</sub>)<br><small>= min</small></th>`;
    html += `<th style="background: rgba(16, 185, 129, 0.3);">x<sub>${k}</sub>*<br><small>optimal</small></th>`;
    html += "</tr></thead>";

    // Data rows
    html += "<tbody>";
    tableData.rows.forEach((row) => {
      const isCurrent = step.currentNode === row.node;
      html += `<tr class="${isCurrent ? "current-row" : ""}">`;
      html += `<td style="background: rgba(245, 158, 11, 0.1);"><strong>${row.node}</strong></td>`;

      // Calculation cells - show the full calculation
      row.calculations.forEach((calc) => {
        let cellClass = calc.isMin ? "min-value" : "";
        let cellContent = calc.display;

        // Make the calculation more readable
        if (
          calc.edgeCost !== undefined &&
          calc.edgeCost !== Infinity &&
          calc.nextCost !== undefined &&
          calc.nextCost !== Infinity
        ) {
          cellContent = `${calc.edgeCost} + ${calc.nextCost} = <strong>${calc.totalCost}</strong>`;
        } else if (calc.display === "M") {
          cellContent = '<span style="color: var(--danger-color);">M</span>';
        }

        html += `<td class="${cellClass}">${cellContent}</td>`;
      });

      // f_k(x_k) and x_k*
      const costDisplay = row.minCost === Infinity ? "∞" : row.minCost;
      html += `<td class="min-value"><strong>${costDisplay}</strong></td>`;
      html += `<td class="optimal-decision"><strong>${
        row.optimalNext || "-"
      }</strong></td>`;
      html += "</tr>";
    });

    html += "</tbody></table>";

    // Add detailed explanation below table
    html += `
      <div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0, 0, 0, 0.2); border-radius: 8px; font-size: 0.9rem;">
        <p style="color: var(--accent-color); font-weight: 600; margin-bottom: 0.5rem;">📋 Stage ${k} Summary:</p>
        <ul style="margin-left: 1.5rem; color: var(--text-muted);">
    `;

    tableData.rows.forEach((row) => {
      const costDisplay = row.minCost === Infinity ? "∞" : row.minCost;
      const nextDisplay = row.optimalNext || "none";
      html += `<li>f<sub>${k}</sub>(${row.node}) = <strong style="color: var(--accent-color);">${costDisplay}</strong>, x<sub>${k}</sub>* = <strong style="color: var(--primary-color);">${nextDisplay}</strong></li>`;
    });

    html += `
        </ul>
        <p style="margin-top: 0.75rem; color: var(--text-muted);"><strong>Note:</strong> M = ∞ (infinity) means no direct edge exists between nodes.</p>
      </div>
    `;

    els.dpTableContent.innerHTML = html;
  }

  /**
   * Render calculation details
   */
  function renderCalculation(step) {
    if (!step.calculations || step.calculations.length === 0) {
      els.calculationBox.classList.add("hidden");
      return;
    }

    els.calculationBox.classList.remove("hidden");

    let html = '<div class="calculation-content">';
    html += `<p><strong>Evaluating node ${step.currentNode}:</strong></p>`;

    step.calculations.forEach((calc) => {
      const chosenClass = calc.isChosen ? "chosen" : "";
      html += `
        <div class="calculation-row ${chosenClass}">
          <span class="next-node">${calc.nextNode}</span>
          <span class="formula">${calc.formula}</span>
          <span class="result">${calc.isChosen ? "✓ " : ""}${
        calc.totalCost
      }</span>
        </div>
      `;
    });

    // Result
    if (step.result) {
      const costDisplay =
        step.result.cost === Infinity ? "∞" : step.result.cost;
      html += `
        <div class="calculation-result">
          f<sub>${step.currentStage}</sub>(${
        step.result.node
      }) = <strong>${costDisplay}</strong>
          ${
            step.result.optimalNext
              ? ` → x<sub>${step.currentStage}</sub>* = <strong>${step.result.optimalNext}</strong>`
              : ""
          }
        </div>
      `;
    }

    html += "</div>";
    els.calculationContent.innerHTML = html;
  }

  /**
   * Render optimal path visualization
   */
  function renderOptimalPath(solution) {
    let pathHtml = '<div class="optimal-path-display">';

    solution.pathDetails.forEach((detail, index) => {
      if (index === 0) {
        pathHtml += `<span class="path-node">${detail.from}</span>`;
      }
      pathHtml += `<span class="path-arrow">→</span>`;
      pathHtml += `<span class="path-edge-cost">${detail.cost}</span>`;
      pathHtml += `<span class="path-arrow">→</span>`;
      pathHtml += `<span class="path-node">${detail.to}</span>`;
    });

    pathHtml += "</div>";

    const existingContent = els.solutionDetails.innerHTML;
    els.solutionDetails.innerHTML = existingContent + pathHtml;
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
    els.autoSolveBtn.textContent = "▶ Auto Solve (Animate)";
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

  // Load example on start
  loadExample();
});
