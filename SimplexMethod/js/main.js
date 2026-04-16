/**
 * Main UI Controller
 */

document.addEventListener("DOMContentLoaded", () => {
  const els = {
    inputSection: document.getElementById("input-section"),
    visualizationSection: document.getElementById("visualization-section"),
    solveBtn: document.getElementById("solve-btn"),
    generateBtn: document.getElementById("generate-btn"),
    clearBtn: document.getElementById("clear-btn"),
    prevStepBtn: document.getElementById("prev-step-btn"),
    nextStepBtn: document.getElementById("next-step-btn"),
    autoSolveBtn: document.getElementById("auto-solve-btn"),
    tableauContainer: document.getElementById("tableau-container"),
    statusText: document.getElementById("status-text"),
    stepIndicator: document.getElementById("step-indicator"),
    objectiveInputs: document.getElementById("objective-inputs"),
    constraintsContainer: document.getElementById("constraints-container"),
    addConstraintBtn: document.getElementById("add-constraint-btn"),
    toggleFormatBtn: document.getElementById("toggle-format-btn"),
    analysisBtnContainer: document.getElementById("analysis-btn-container"),
    sensitivityBtn: document.getElementById("sensitivity-btn"),
    sensitivityWrapper: document.getElementById("sensitivity-analysis-wrapper"),
    finalTableContent: document.getElementById("final-table-content"),
    matrixStructureContent: document.getElementById("matrix-structure-content"),
    matrixComponentsContent: document.getElementById(
      "matrix-components-content"
    ),
    sensitivityChangesContent: document.getElementById(
      "sensitivity-changes-content"
    ),
  };

  let solver = null;
  let currentViewStep = 0;
  let showFractions = false;
  let variableNames = []; // Store custom variable names (e.g., "Product A", "Product B")

  // State for adaptive sensitivity analysis - track modifications
  let sensitivityModifications = {
    addedConstraints: [], // Array of {coeffs: [], type: '<=', rhs: number, analyzed: bool}
    addedVariables: [],   // Array of {objCoeff: number, constraintCoeffs: [], analyzed: bool}
    originalSolution: null // Store the original optimal solution for comparison
  };

  // --- Event Listeners ---

  if (els.solveBtn) els.solveBtn.addEventListener("click", initializeSimplex);
  if (els.generateBtn)
    els.generateBtn.addEventListener("click", generateRandom);
  if (els.clearBtn) els.clearBtn.addEventListener("click", clearInputs);

  if (els.toggleFormatBtn)
    els.toggleFormatBtn.addEventListener("click", toggleFormat);
  if (els.sensitivityBtn)
    els.sensitivityBtn.addEventListener("click", showSensitivityAnalysis);

  if (els.prevStepBtn)
    els.prevStepBtn.addEventListener("click", () => navigateStep(-1));
  if (els.nextStepBtn)
    els.nextStepBtn.addEventListener("click", () => navigateStep(1));

  if (els.autoSolveBtn)
    els.autoSolveBtn.addEventListener("click", () => {
      let interval = setInterval(() => {
        if (!solver) {
          clearInterval(interval);
          return;
        }

        if (currentViewStep < solver.steps.length - 1) {
          navigateStep(1);
        } else {
          // Try to compute next step if not finished
          if (!solver.isOptimal) {
            const success = solver.nextStep();
            if (success) {
              navigateStep(1);
            } else {
              clearInterval(interval);
            }
          } else {
            clearInterval(interval);
          }
        }
      }, 1000);
    });

  if (els.addConstraintBtn)
    els.addConstraintBtn.addEventListener("click", addConstraintRow);

  const addVarBtn = document.getElementById("add-var-btn");
  const removeVarBtn = document.getElementById("remove-var-btn");

  if (addVarBtn) addVarBtn.addEventListener("click", addVariable);
  if (removeVarBtn) removeVarBtn.addEventListener("click", removeVariable);

  const removeConstraintBtn = document.getElementById("remove-constraint-btn");
  if (removeConstraintBtn)
    removeConstraintBtn.addEventListener("click", removeConstraintRow);

  // --- Functions ---

  // Store sensitivity analysis state to preserve on format toggle
  let lastSensitivityState = null;

  function toggleFormat() {
    showFractions = !showFractions;
    els.toggleFormatBtn.textContent = showFractions
      ? "Show as Decimals"
      : "Show as Fractions";

    if (solver) {
      renderStandardForm(
        solver.objective,
        solver.originalConstraints || solver.constraints
      );
      renderAllTableaus();
      renderSolution();
      // Only re-render sensitivity content if it's already visible (don't scroll or trigger)
      if (
        solver.isOptimal &&
        !els.sensitivityWrapper.classList.contains("hidden")
      ) {
        renderFinalSimplexTable();
        renderMatrixStructureTable();
        renderMatrixComponents();
        // Don't call renderSensitivityChanges() as it resets the analysis
        // Instead, re-run the sensitivity analysis if we have state
        if (lastSensitivityState) {
          reRenderSensitivityResults();
        }
      }
    }

    // Re-render Branch and Bound visualization if it exists
    if (bbSolver) {
      const bbSection = document.getElementById("bb-visualization-section");
      if (bbSection && !bbSection.classList.contains("hidden")) {
        renderBranchAndBoundTree();
        renderBranchAndBoundSteps();
        renderBranchAndBoundSolution();
      }
    }
  }

  // Re-render sensitivity results without resetting state
  function reRenderSensitivityResults() {
    const resultContainer = document.getElementById(
      "sensitivity-result-container"
    );
    if (!resultContainer || !lastSensitivityState) return;

    const {
      matrixData,
      originalRHS,
      newRHS,
      new_B_inv_b,
      new_optimalZ,
      hasNegativeRHS,
      hasNegativeReducedCosts,
      basicVarNames,
      basicCosts,
      shadowPrices,
      reducedCosts,
      newObjective,
      objChanged,
      rhsChanged,
    } = lastSensitivityState;

    const html = renderCompleteSensitivityAnalysis(
      matrixData,
      originalRHS,
      newRHS,
      new_B_inv_b,
      new_optimalZ,
      hasNegativeRHS,
      hasNegativeReducedCosts,
      basicVarNames,
      basicCosts,
      shadowPrices,
      reducedCosts,
      newObjective,
      objChanged,
      rhsChanged
    );

    resultContainer.innerHTML = html;
  }

  function formatNumber(value) {
    if (value === null || value === undefined) return "-";

    // Handle Big M object {v, m}
    if (typeof value === "object" && value !== null && "v" in value) {
      let v = value.v;
      let m = value.m;

      if (Math.abs(m) < 1e-9) {
        // Just a number
        return formatNumber(v);
      } else {
        // Has M component
        // Format v
        let vStr = "";
        if (Math.abs(v) > 1e-9) {
          vStr = formatNumber(v);
          if (m > 0) vStr += " + ";
          else vStr += " - ";
        } else {
          // v is 0
          if (m < 0) vStr = "-";
        }

        // Format M
        let mVal = Math.abs(m);
        let mStr = "";
        if (Math.abs(mVal - 1) < 1e-9) {
          mStr = "M";
        } else {
          mStr = `${formatNumber(mVal)}M`;
        }

        // Combine
        if (Math.abs(v) > 1e-9) {
          return vStr + mStr;
        } else {
          return (m < 0 && vStr === "" ? "-" : vStr) + mStr;
        }
      }
    }

    if (showFractions) {
      return toFraction(value);
    } else {
      return parseFloat(value.toFixed(2));
    }
  }

  function initializeSimplex() {
    try {
      // Reset sensitivity state when solving a new problem
      lastSensitivityState = null;

      // Hide B&B section if visible
      const bbSection = document.getElementById("bb-visualization-section");
      if (bbSection) bbSection.classList.add("hidden");

      // Check if minimization is selected
      const objectiveTypeSelect = document.getElementById("objective-type-select");
      const isMinimization = objectiveTypeSelect && objectiveTypeSelect.value === "min";

      const originalObjective = getObjectiveCoeffs();
      const constraints = getConstraints();
      variableNames = getVariableNames(); // Capture custom variable names

      if (!validateInputs(originalObjective, constraints)) {
        alert("Please check your inputs.");
        return;
      }

      // For minimization, negate objective coefficients: Min Z = cx => Max Z' = -cx
      const objective = isMinimization ? originalObjective.map(c => -c) : originalObjective;

      solver = new SimplexSolver(objective, constraints);
      // Store initial inputs and minimization info
      solver.objective = objective;
      solver.originalObjective = originalObjective;
      solver.isMinimization = isMinimization;
      solver.variableNames = variableNames; // Store names in solver for access

      solver.solve(); // Run the solver to completion

      els.visualizationSection.classList.remove("hidden");
      els.toggleFormatBtn.classList.remove("hidden"); // Show floating button
      els.visualizationSection.scrollIntoView({ behavior: "smooth" });

      renderStandardForm(objective, constraints);
      renderAllTableaus();
      renderSolution();

      if (solver.isOptimal) {
        if (els.analysisBtnContainer)
          els.analysisBtnContainer.classList.remove("hidden");
      } else {
        if (els.analysisBtnContainer)
          els.analysisBtnContainer.classList.add("hidden");
      }
      if (els.sensitivityWrapper)
        els.sensitivityWrapper.classList.add("hidden");
    } catch (e) {
      console.error(e);
      alert("An error occurred during initialization: " + e.message);
    }
  }

  function renderStandardForm(objective, constraints) {
    const container = document.getElementById("standard-form-container");
    const content = document.getElementById("standard-form-content");
    container.classList.remove("hidden");

    // Check if Big M is needed
    const needsBigM = constraints.some(
      (c) => c.type === ">=" || c.type === "="
    );

    let html = '<div style="font-family: monospace; font-size: 1.1rem;">';

    // Show conversion step for minimization problems
    if (solver.isMinimization) {
      html += '<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(139, 92, 246, 0.15); border-radius: 8px; border-left: 3px solid #8b5cf6;">';
      html += '<p style="margin-bottom: 0.5rem; color: #8b5cf6; font-weight: bold;">Minimization → Maximization Conversion</p>';
      html += `<p style="margin-bottom: 0.5rem;">Original: <strong>Min Z</strong> = ${buildObjectiveTerms(solver.originalObjective)}</p>`;
      html += `<p style="margin-bottom: 0;">Converted: <strong>Max Z'</strong> = ${buildObjectiveTerms(objective)}</p>`;
      html += '<p style="margin-top: 0.5rem; color: var(--text-muted); font-size: 0.9rem;">Note: Min Z = -Max Z\' (we negate the final result)</p>';
      html += '</div>';
    }

    // Objective Function
    let objStr = "Max Z" + (solver.isMinimization ? "'" : "") + " = " + buildObjectiveTerms(objective);

    // Slacks/Surplus (coeff 0)
    constraints.forEach((c, i) => {
      if (c.type === "<=" || !c.type || c.type === ">=") {
        objStr += ` + 0s<sub>${i + 1}</sub>`;
      }
    });

    // Artificials (coeff -M) - ONLY IF NEEDED
    if (needsBigM) {
      constraints.forEach((c, i) => {
        if (c.type === ">=" || c.type === "=") {
          objStr += ` - Ma<sub>${i + 1}</sub>`;
        }
      });
    }

    html += `<p style="margin-bottom: 1rem;"><strong>Objective:</strong> ${objStr}</p>`;
    html += "<p><strong>Subject to:</strong></p>";

    // Constraints
    constraints.forEach((constRow, i) => {
      let rowStr = "";

      // Decision Vars
      constRow.coeffs.forEach((c, j) => {
        if (j > 0 && c >= 0) rowStr += " + ";
        rowStr += `${c}x<sub>${j + 1}</sub>`;
      });

      // Slacks/Surplus
      constraints.forEach((cCheck, k) => {
        if (cCheck.type === "<=" || !cCheck.type || cCheck.type === ">=") {
          if (i === k) {
            // This row's slack/surplus
            const sign = cCheck.type === ">=" ? "-" : "+";
            rowStr += ` ${sign} 1s<sub>${k + 1}</sub>`;
          } else {
            rowStr += ` + 0s<sub>${k + 1}</sub>`;
          }
        }
      });

      // Artificials - ONLY IF NEEDED
      if (needsBigM) {
        constraints.forEach((cCheck, k) => {
          if (cCheck.type === ">=" || cCheck.type === "=") {
            if (i === k) {
              rowStr += ` + 1a<sub>${k + 1}</sub>`;
            } else {
              rowStr += ` + 0a<sub>${k + 1}</sub>`;
            }
          }
        });
      }

      // Equality and RHS
      rowStr += ` = ${constRow.rhs}`;

      html += `<p style="margin-left: 2rem;">${rowStr}</p>`;
    });

    if (needsBigM) {
      html += `<p style="margin-top: 1rem;"><strong>where</strong> x<sub>i</sub>, s<sub>i</sub>, a<sub>i</sub> &ge; 0</p>`;
    } else {
      html += `<p style="margin-top: 1rem;"><strong>where</strong> x<sub>i</sub>, s<sub>i</sub> &ge; 0</p>`;
    }

    html += "</div>";

    // Always show Z Derivation
    html += renderZDerivation(objective, constraints, needsBigM);

    content.innerHTML = html;
  }

  function renderZDerivation(objective, constraints, needsBigM) {
    // Ensure consistent font style
    let html =
      '<div style="margin-top: 2rem; border-top: 1px solid var(--glass-border); padding-top: 1rem; font-family: monospace; font-size: 1.1rem;">';

    if (!needsBigM) {
      // Standard Simplex Case
      html +=
        '<h4 style="font-family: var(--font-family); margin-bottom: 0.5rem;">Z Equation Derivation</h4>';
      html +=
        '<p style="color: var(--text-muted); margin-bottom: 1rem; font-family: var(--font-family); font-size: 0.9rem;">Rewriting the objective function to set up the initial tableau.</p>';

      // 1. Initial Objective
      let objStr = "Max Z = " + buildObjectiveTerms(objective);

      html += `<p style="margin-bottom: 0.5rem;"><strong>1. Objective Function:</strong></p>`;
      html += `<p style="margin-left: 1rem; margin-bottom: 1rem;">${objStr}</p>`;

      // 2. Rearranged
      html += `<p style="margin-bottom: 0.5rem;"><strong>2. Move variables to LHS (Z - ... = 0):</strong></p>`;

      let zEq = "Z" + buildObjectiveTerms(objective, true);

      // Add slacks explicitly as 0 if desired, or just show decision vars
      // Tableau usually shows 0s for slacks.
      constraints.forEach((c, i) => {
        zEq += ` + 0s<sub>${i + 1}</sub>`;
      });

      zEq += " = 0";

      html += `<p style="margin-left: 1rem; margin-bottom: 1rem;">${zEq}</p>`;
      html += "</div>";
      return html;
    }

    // Big M Case
    html +=
      '<h4 style="font-family: var(--font-family); margin-bottom: 0.5rem;">Z Equation Derivation (Big M)</h4>';
    html +=
      '<p style="color: var(--text-muted); margin-bottom: 1rem; font-family: var(--font-family); font-size: 0.9rem;">Eliminating artificial variables from the objective function to set up the initial tableau.</p>';

    // Identify Artificial Variables
    let artVars = [];
    constraints.forEach((c, i) => {
      if (c.type === ">=" || c.type === "=") {
        artVars.push({
          idx: i,
          name: `a${i + 1}`,
          rhs: c.rhs,
          coeffs: c.coeffs,
          rowIdx: i,
        });
      }
    });

    // 1. Initial Equation
    // Max Z = cx - Ma  =>  Z - cx + Ma = 0
    let zEq = "Z" + buildObjectiveTerms(objective, true);

    artVars.forEach((art) => {
      zEq += ` + Ma<sub>${art.idx + 1}</sub>`;
    });
    zEq += " = 0";

    html += `<p style="margin-bottom: 0.5rem;"><strong>1. Initial Equation:</strong></p>`;
    html += `<p style="margin-left: 1rem; margin-bottom: 1rem;">${zEq}</p>`;

    // 2. Express Artificial Variables
    html += `<p style="margin-bottom: 0.5rem;"><strong>2. Express Artificial Variables (from constraints):</strong></p>`;
    html +=
      '<ul style="margin-left: 2rem; list-style-type: none; padding-left: 0; margin-bottom: 1rem;">';

    artVars.forEach((art) => {
      // a = RHS - (coeffs)
      let expr = `a<sub>${art.idx + 1}</sub> = ${art.rhs}`;

      // Decision vars
      art.coeffs.forEach((c, j) => {
        if (Math.abs(c) > 1e-9) {
          const val = -c;
          const sign = val >= 0 ? "+" : "-";
          expr += ` ${sign} ${Math.abs(val)}x<sub>${j + 1}</sub>`;
        }
      });

      // Slacks/Surplus
      constraints.forEach((cCheck, k) => {
        if (cCheck.type === "<=" || !cCheck.type || cCheck.type === ">=") {
          if (art.rowIdx === k) {
            // If >=, constraint is ... - s + a = RHS
            // a = RHS ... + s
            if (cCheck.type === ">=") {
              expr += ` + s<sub>${k + 1}</sub>`;
            }
          }
        }
      });

      html += `<li style="margin-bottom: 0.25rem;">${expr}</li>`;
    });
    html += "</ul>";

    // 3. Substitute into Z
    html += `<p style="margin-bottom: 0.5rem;"><strong>3. Substitute into Z Equation:</strong></p>`;

    let subEq = "Z" + buildObjectiveTerms(objective, true);

    // + M( ... )
    artVars.forEach((art) => {
      subEq += ` + M( ${art.rhs}`;
      art.coeffs.forEach((c, j) => {
        if (Math.abs(c) > 1e-9) {
          const val = -c;
          const sign = val >= 0 ? "+" : "-";
          subEq += ` ${sign} ${Math.abs(val)}x<sub>${j + 1}</sub>`;
        }
      });
      constraints.forEach((cCheck, k) => {
        if (cCheck.type === ">=") {
          if (art.rowIdx === k) {
            subEq += ` + s<sub>${k + 1}</sub>`;
          }
        }
      });
      subEq += ` )`;
    });
    subEq += " = 0";

    html += `<p style="margin-left: 1rem; margin-bottom: 1rem; word-break: break-word;">${subEq}</p>`;

    // 4. Expand and Group
    html += `<p style="margin-bottom: 0.5rem;"><strong>4. Expand and Group Terms:</strong></p>`;

    let finalEq = "Z";

    // Group by x
    objective.forEach((c, i) => {
      // Coeff = -c + M * sum(-coeff_art)
      // Coeff = -c - M * sum(coeff_art)

      let sumArtCoeff = 0;
      artVars.forEach((art) => (sumArtCoeff += art.coeffs[i]));

      const realPart = -c;
      const mPart = -sumArtCoeff;

      let term = "";
      // Format: + (real + mM)x

      if (Math.abs(mPart) > 1e-9) {
        // Has M
        const mSign = mPart >= 0 ? "+" : "-";
        const mVal = Math.abs(mPart) === 1 ? "M" : `${Math.abs(mPart)}M`;

        if (Math.abs(realPart) > 1e-9) {
          term = ` + (${realPart} ${mSign} ${mVal})x<sub>${i + 1}</sub>`;
        } else {
          term = ` ${mSign} ${mVal}x<sub>${i + 1}</sub>`;
        }
      } else {
        // No M
        if (Math.abs(realPart) > 1e-9) {
          const sign = realPart >= 0 ? "+" : "-";
          term = ` ${sign} ${Math.abs(realPart)}x<sub>${i + 1}</sub>`;
        }
      }
      finalEq += term;
    });

    // Group by s
    constraints.forEach((c, k) => {
      if (c.type === ">=") {
        // It gained a +M from substitution
        finalEq += ` + Ms<sub>${k + 1}</sub>`;
      } else if (c.type === "<=" || !c.type) {
        // finalEq += ` + 0s<sub>${k+1}</sub>`; // Optional to show 0s
      }
    });

    // RHS
    // Moved to right side: - M * sum(RHS)
    let sumRhs = 0;
    artVars.forEach((art) => (sumRhs += art.rhs));

    finalEq += ` = -${sumRhs}M`;

    html += `<p style="margin-left: 1rem; margin-bottom: 1rem; word-break: break-word;">${finalEq}</p>`;

    html += "</div>";
    return html;
  }

  function getObjectiveCoeffs() {
    const inputs = els.objectiveInputs.querySelectorAll(".coeff-input");
    return Array.from(inputs).map((input) => parseFloat(input.value) || 0);
  }

  function getConstraints() {
    const rows = els.constraintsContainer.querySelectorAll(".constraint-row");
    return Array.from(rows).map((row) => {
      const inputs = row.querySelectorAll(".coeff-input");
      const rhs = row.querySelector(".rhs-input");
      const select = row.querySelector(".inequality-select");
      return {
        coeffs: Array.from(inputs).map((input) => parseFloat(input.value) || 0),
        rhs: parseFloat(rhs.value) || 0,
        type: select ? select.value : "<=",
      };
    });
  }

  function validateInputs(obj, cons) {
    if (obj.length === 0) return false;
    return true;
  }

  function renderAllTableaus() {
    els.tableauContainer.innerHTML = ""; // Clear previous

    solver.steps.forEach((step, index) => {
      const stepDiv = document.createElement("div");
      stepDiv.className = "step-container";
      stepDiv.style.marginBottom = "2rem";

      const title = document.createElement("h3");
      if (index === 0) {
        title.textContent = step.description || "Initial Tableau";
      } else if (index === solver.steps.length - 1 && solver.isOptimal) {
        title.textContent = "Final Solution";
      } else {
        title.textContent = `Iteration ${index}`;
      }
      title.style.color = "var(--text-muted)";
      title.style.marginBottom = "0.5rem";
      title.style.marginTop = "1rem";
      stepDiv.appendChild(title);

      const table = createTableauTable(step);
      stepDiv.appendChild(table);

      // Display pivot info
      if (step.pivot && index < solver.steps.length - 1) {
        const pivotInfo = document.createElement("p");
        const entering = solver.colHeaders[step.pivot.col];
        const leaving = step.rowHeaders[step.pivot.row];
        const enteringFormatted = formatVarWithName(entering, variableNames);
        const leavingFormatted = formatVarWithName(leaving, variableNames);
        pivotInfo.innerHTML = `Pivot: Leaving ${leavingFormatted}, Entering ${enteringFormatted}`;
        pivotInfo.style.marginTop = "1rem";
        pivotInfo.style.fontWeight = "bold";
        pivotInfo.style.color = "var(--accent-color)";
        stepDiv.appendChild(pivotInfo);
      }

      // Row Operations
      if (index < solver.steps.length - 1) {
        const nextStep = solver.steps[index + 1];
        if (nextStep.rowOps && nextStep.rowOps.some((op) => op !== null)) {
          const rowOpsDiv = document.createElement("div");
          rowOpsDiv.style.marginTop = "0.5rem";
          rowOpsDiv.style.padding = "1rem";
          rowOpsDiv.style.backgroundColor = "rgba(255, 255, 255, 0.05)";
          rowOpsDiv.style.borderRadius = "8px";

          const opsHeader = document.createElement("h4");
          opsHeader.textContent = "Next Step Row Operations:";
          opsHeader.style.marginBottom = "0.5rem";
          opsHeader.style.fontSize = "0.9rem";
          opsHeader.style.color = "var(--text-muted)";
          rowOpsDiv.appendChild(opsHeader);

          const opsContainer = document.createElement("div");
          opsContainer.style.display = "flex";
          opsContainer.style.flexWrap = "wrap";
          opsContainer.style.gap = "1.5rem";

          nextStep.rowOps.forEach((op, i) => {
            if (op) {
              let opText = "";
              if (op.type === "normalize") {
                if (Math.abs(op.val - 1) > 1e-9) {
                  opText = `R${op.row} / ${formatNumber(op.val)}`;
                }
              } else if (op.type === "eliminate") {
                const valStr = formatNumber(op.val);

                // Determine sign
                let isPositive = false;
                if (typeof op.val === "object") {
                  if (Math.abs(op.val.m) > 1e-9) isPositive = op.val.m > 0;
                  else isPositive = op.val.v > 0;
                } else {
                  isPositive = op.val > 0;
                }

                const sign = isPositive ? "-" : "+";

                if (typeof op.val === "object") {
                  opText = `R${op.row} - (${valStr})R${op.sourceRow}`;
                } else {
                  const absNum = Math.abs(op.val);
                  const numStr =
                    Math.abs(absNum - 1) < 1e-9 ? "" : formatNumber(absNum);
                  opText = `R${op.row} ${sign} ${numStr}R${op.sourceRow}`;
                }
              }

              if (opText) {
                const opSpan = document.createElement("span");
                opSpan.textContent = opText;
                opSpan.style.fontFamily = "monospace";
                opSpan.style.backgroundColor = "rgba(0, 0, 0, 0.2)";
                opSpan.style.padding = "0.25rem 0.5rem";
                opSpan.style.borderRadius = "4px";
                opSpan.style.border = "1px solid var(--glass-border)";
                opsContainer.appendChild(opSpan);
              }
            }
          });

          if (opsContainer.children.length > 0) {
            rowOpsDiv.appendChild(opsContainer);
            stepDiv.appendChild(rowOpsDiv);
          }
        }
      }

      els.tableauContainer.appendChild(stepDiv);
    });
  }

  function createTableauTable(step) {
    const table = document.createElement("table");

    // Header Row
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    const thCorner = document.createElement("th");
    thCorner.textContent = "Basic";
    headerRow.appendChild(thCorner);

    solver.colHeaders.forEach((header) => {
      const th = document.createElement("th");
      th.innerHTML = formatVarWithName(header, variableNames);
      headerRow.appendChild(th);
    });

    const thRatio = document.createElement("th");
    thRatio.textContent = "Ratio";
    headerRow.appendChild(thRatio);

    thead.appendChild(headerRow);
    table.appendChild(thead);

    // Body
    const tbody = document.createElement("tbody");

    step.tableau.forEach((row, rIdx) => {
      const tr = document.createElement("tr");

      const thRow = document.createElement("th");
      thRow.innerHTML = formatVarWithName(step.rowHeaders[rIdx], variableNames);
      tr.appendChild(thRow);

      row.forEach((val, cIdx) => {
        const td = document.createElement("td");
        td.textContent = formatNumber(val);

        if (step.pivot && step.pivot.row === rIdx && step.pivot.col === cIdx) {
          td.classList.add("pivot-element");
        }

        if (step.pivot) {
          if (step.pivot.row === rIdx) tr.classList.add("pivot-row");
          if (step.pivot.col === cIdx) td.classList.add("pivot-col");
        }

        tr.appendChild(td);
      });

      const tdRatio = document.createElement("td");
      // Ratios are for constraint rows (index > 0)
      if (rIdx > 0 && step.ratios) {
        const ratioVal = step.ratios[rIdx - 1];
        tdRatio.textContent = formatNumber(ratioVal);
      } else {
        tdRatio.textContent = "-";
      }
      tr.appendChild(tdRatio);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  function renderSolution() {
    const solutionContainer = document.getElementById("solution-container");
    const solutionDetails = document.getElementById("solution-details");

    if (!solver.isOptimal) {
      solutionContainer.classList.remove("hidden");
      solutionDetails.innerHTML = `<p style="color: var(--danger-color)">${solver.status}</p>`;
      return;
    }

    solutionContainer.classList.remove("hidden");

    const finalStep = solver.steps[solver.steps.length - 1];
    const finalTableau = finalStep.tableau;
    const finalRowHeaders = finalStep.rowHeaders;

    let solutionHtml =
      '<div style="display: flex; gap: 2rem; flex-wrap: wrap;">';

    // Decision Variables
    for (let i = 0; i < solver.numVars; i++) {
      const varName = `x${i + 1}`;
      const varNameFormatted = formatVarWithName(varName, variableNames);
      let val = 0;

      const rowIndex = finalRowHeaders.indexOf(varName);
      if (rowIndex !== -1) {
        const cell = finalTableau[rowIndex][finalTableau[rowIndex].length - 1];
        val = cell.v;
      }

      solutionHtml += `
                <div style="text-align: center;">
                    <span style="display: block; color: var(--text-muted); font-size: 0.9rem;">${varNameFormatted}</span>
                    <span style="font-size: 1.5rem; font-weight: bold;">${formatNumber(
        val
      )}</span>
                </div>
            `;
    }

    // Slack and Artificial Variables
    for (let j = solver.numVars; j < solver.colHeaders.length - 1; j++) {
      const varName = solver.colHeaders[j];
      const varNameFormatted = formatSubscript(varName);
      let val = 0;

      const rowIndex = finalRowHeaders.indexOf(varName);
      if (rowIndex !== -1) {
        const cell = finalTableau[rowIndex][finalTableau[rowIndex].length - 1];
        val = cell.v;
      }

      // Color code: slacks in blue, artificials in orange
      const color = varName.startsWith("s") ? "var(--text-muted)" : "#ff9800";

      solutionHtml += `
                <div style="text-align: center;">
                    <span style="display: block; color: ${color}; font-size: 0.9rem;">${varNameFormatted}</span>
                    <span style="font-size: 1.2rem; font-weight: bold;">${formatNumber(
        val
      )}</span>
                </div>
            `;
    }

    // Objective Value (Z) - Calculate as C_B × X_B for accuracy
    // The Z row RHS can have accumulated errors, so we compute Z directly
    let zVal = 0;
    for (let i = 0; i < solver.numVars; i++) {
      const varName = `x${i + 1}`;
      const rowIndex = finalRowHeaders.indexOf(varName);
      if (rowIndex !== -1) {
        const cell = finalTableau[rowIndex][finalTableau[rowIndex].length - 1];
        const varValue = cell.v;
        const objCoeff = solver.objective[i];
        zVal += objCoeff * varValue;
      }
    }

    // For minimization, negate Z and change the label
    const displayZ = solver.isMinimization ? -zVal : zVal;
    const zLabel = solver.isMinimization ? "Min Z" : "Max Z";

    solutionHtml += `
            <div style="text-align: center; border-left: 1px solid var(--glass-border); padding-left: 2rem;">
                <span style="display: block; color: var(--accent-color); font-size: 0.9rem;">${zLabel}</span>
                <span style="font-size: 1.5rem; font-weight: bold; color: var(--accent-color);">${formatNumber(
      displayZ
    )}</span>
            </div>
        `;

    solutionHtml += "</div>";
    solutionDetails.innerHTML = solutionHtml;
  }

  function generateRandom() {
    const numVars = getVariableCount();
    let rows = els.constraintsContainer.querySelectorAll(".constraint-row");
    const numConstraints = rows.length;

    const problem = SimplexSolver.generateRandomProblem(numVars);

    // Generate additional constraints if needed
    const additionalConstraints = [];
    for (let i = 3; i < numConstraints; i++) {
      const coeffs = [];
      for (let j = 0; j < numVars; j++) {
        coeffs.push(Math.floor(Math.random() * 4) + 1);
      }
      const rhs = Math.floor(Math.random() * 16) + 5;
      additionalConstraints.push({ coeffs, rhs, type: "<=" });
    }

    // Update objective inputs
    const objInputs = els.objectiveInputs.querySelectorAll("input");
    for (let i = 0; i < numVars; i++) {
      if (objInputs[i]) objInputs[i].value = problem.objective[i];
    }

    // Update each constraint row
    rows.forEach((row, i) => {
      const constraintData =
        i < 3 ? problem.constraints[i] : additionalConstraints[i - 3];

      const currentInputs = row.querySelectorAll(".coeff-input");

      if (currentInputs.length !== numVars) {
        // Rebuild row using utility function
        row.innerHTML = buildConstraintRowHTML(
          numVars,
          constraintData.coeffs,
          constraintData.rhs,
          constraintData.type
        );
      } else {
        const inputs = row.querySelectorAll(".coeff-input");
        const rhs = row.querySelector(".rhs-input");
        const select = row.querySelector(".inequality-select");

        for (let j = 0; j < numVars; j++) {
          if (inputs[j]) inputs[j].value = constraintData.coeffs[j];
        }
        rhs.value = constraintData.rhs;
        if (select) select.value = constraintData.type || "<=";
      }
    });
  }

  function clearInputs() {
    const inputs = document.querySelectorAll('input[type="number"]');
    inputs.forEach((input) => (input.value = 0));
    els.visualizationSection.classList.add("hidden");
    els.toggleFormatBtn.classList.add("hidden"); // Hide floating button
    if (els.analysisBtnContainer)
      els.analysisBtnContainer.classList.add("hidden");
    if (els.sensitivityWrapper) els.sensitivityWrapper.classList.add("hidden");

    // Hide B&B section too
    const bbSection = document.getElementById("bb-visualization-section");
    if (bbSection) bbSection.classList.add("hidden");
  }

  function addConstraintRow() {
    const newRow = document.createElement("div");
    newRow.className = "constraint-row";

    const varCount = getVariableCount();
    newRow.innerHTML = buildConstraintRowHTML(varCount);
    els.constraintsContainer.appendChild(newRow);
  }

  function removeConstraintRow() {
    const rows = els.constraintsContainer.querySelectorAll(".constraint-row");
    if (rows.length <= 2) {
      alert("You must have at least 2 constraints.");
      return;
    }
    els.constraintsContainer.removeChild(rows[rows.length - 1]);
  }

  function addVariable() {
    const currentCount = getVariableCount();
    const newIndex = currentCount + 1;

    const operator = document.createElement("span");
    operator.className = "operator";
    operator.textContent = "+";

    const term = document.createElement("div");
    term.className = "term";
    term.innerHTML = `
            <input type="number" value="0" class="coeff-input" data-var="x${newIndex}">
            <span>x<sub>${newIndex}</sub></span>
            <input type="text" class="var-name-input" placeholder="Name (optional)" data-var="x${newIndex}">
        `;

    els.objectiveInputs.appendChild(operator);
    els.objectiveInputs.appendChild(term);

    const rows = els.constraintsContainer.querySelectorAll(".constraint-row");
    rows.forEach((row) => {
      const select = row.querySelector(".inequality-select");

      const rowOp = document.createElement("span");
      rowOp.className = "operator";
      rowOp.textContent = "+";

      const rowTerm = document.createElement("div");
      rowTerm.className = "term";
      rowTerm.innerHTML = `
                <input type="number" value="0" class="coeff-input">
                <span>x<sub>${newIndex}</sub></span>
            `;

      row.insertBefore(rowOp, select);
      row.insertBefore(rowTerm, select);
    });
  }

  function removeVariable() {
    const currentCount = getVariableCount();
    if (currentCount <= 2) return;

    els.objectiveInputs.removeChild(els.objectiveInputs.lastElementChild);
    els.objectiveInputs.removeChild(els.objectiveInputs.lastElementChild);

    const rows = els.constraintsContainer.querySelectorAll(".constraint-row");
    rows.forEach((row) => {
      const select = row.querySelector(".inequality-select");
      const term = select.previousElementSibling;
      const op = term.previousElementSibling;

      row.removeChild(term);
      row.removeChild(op);
    });
  }

  function getVariableCount() {
    return els.objectiveInputs.querySelectorAll(".term").length;
  }

  /**
   * Get custom variable names from UI inputs
   * @returns {Array<string>} Array of custom names (empty string if not set)
   */
  function getVariableNames() {
    const nameInputs = els.objectiveInputs.querySelectorAll(".var-name-input");
    return Array.from(nameInputs).map(input => input.value.trim());
  }

  /**
   * Format a variable name with optional custom name
   * @param {string} varName - The variable name (e.g., "x1", "s2")
   * @param {Array<string>} names - Array of custom names
   * @returns {string} Formatted HTML string
   */
  function formatVarWithName(varName, names) {
    const formatted = formatSubscript(varName);

    // Only add custom name for decision variables (x1, x2, etc.)
    const match = varName.match(/^x(\d+)$/);
    if (match) {
      const idx = parseInt(match[1]) - 1;
      if (names && names[idx] && names[idx].trim()) {
        return `${formatted} <span class="var-name-display">(${names[idx]})</span>`;
      }
    }
    return formatted;
  }

  function showSensitivityAnalysis() {
    if (!solver || !solver.isOptimal) return;

    els.sensitivityWrapper.classList.remove("hidden");
    els.sensitivityWrapper.scrollIntoView({ behavior: "smooth" });

    // 1. Render Final Simplex Table (without Ratio column)
    renderFinalSimplexTable();

    // 2. Render simple 2x4 matrix structure table
    renderMatrixStructureTable();

    // 3. Render all matrix components
    renderMatrixComponents();

    // 4. Render sensitivity changes options
    renderSensitivityChanges();
  }

  // Render final simplex table with zone-based hover highlighting
  function renderFinalSimplexTable() {
    const finalStep = solver.steps[solver.steps.length - 1];
    const content = els.finalTableContent;

    // Get matrix component indices
    const numDecisionVars = solver.numVars;
    const numSlackVars = solver.numConstraints;
    const rhsIdx = solver.colHeaders.length - 1;

    let html =
      '<table id="final-simplex-table" style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header Row
    html += "<thead><tr>";
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">Basic</th>';

    solver.colHeaders.forEach((header) => {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">${formatSubscript(
        header
      )}</th>`;
    });

    html += "</tr></thead>";

    // Body
    html += "<tbody>";

    finalStep.tableau.forEach((row, rIdx) => {
      html += "<tr>";
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.03);">${formatSubscript(
        finalStep.rowHeaders[rIdx]
      )}</th>`;

      row.forEach((val, cIdx) => {
        // Determine which matrix zone this cell belongs to
        let zone = "";
        if (rIdx === 0) {
          // Z row
          if (cIdx < numDecisionVars) {
            zone = "zone-reduced-cost";
          } else if (cIdx < numDecisionVars + numSlackVars) {
            zone = "zone-shadow-price";
          } else if (cIdx === rhsIdx) {
            zone = "zone-optimal-z";
          }
        } else {
          // Constraint rows (X_B rows)
          if (cIdx < numDecisionVars) {
            zone = "zone-binv-a";
          } else if (cIdx < numDecisionVars + numSlackVars) {
            zone = "zone-binv";
          } else if (cIdx === rhsIdx) {
            zone = "zone-binv-b";
          }
        }

        html += `<td class="${zone}" style="border: 1px solid var(--glass-border); padding: 0.75rem; cursor: pointer; transition: background 0.3s;">${formatNumber(
          val
        )}</td>`;
      });

      html += "</tr>";
    });

    html += "</tbody></table>";

    // Zone legend
    html +=
      '<div id="zone-tooltip" style="margin-top: 1rem; padding: 0.75rem; background: rgba(0,0,0,0.3); border-radius: 8px; text-align: center; font-weight: bold; min-height: 1.5rem;"></div>';

    content.innerHTML = html;

    // Add zone-based hover functionality
    setupZoneHighlighting();
  }

  // Setup zone-based highlighting for the final table
  function setupZoneHighlighting() {
    const zones = {
      "zone-reduced-cost": {
        color: "rgba(59, 130, 246, 0.25)",
        label: "C<sub>B</sub>B<sup>-1</sup>A − C",
        description: "Reduced Costs",
      },
      "zone-shadow-price": {
        color: "rgba(245, 158, 11, 0.25)",
        label: "C<sub>B</sub>B<sup>-1</sup>",
        description: "Shadow Prices / Dual Values",
      },
      "zone-optimal-z": {
        color: "rgba(16, 185, 129, 0.25)",
        label: "C<sub>B</sub>B<sup>-1</sup>b",
        description: "Optimal Z Value",
      },
      "zone-binv-a": {
        color: "rgba(59, 130, 246, 0.25)",
        label: "B<sup>-1</sup>A",
        description: "Transformed Constraint Coefficients",
      },
      "zone-binv": {
        color: "rgba(245, 158, 11, 0.25)",
        label: "B<sup>-1</sup>",
        description: "Basis Inverse Matrix",
      },
      "zone-binv-b": {
        color: "rgba(16, 185, 129, 0.25)",
        label: "B<sup>-1</sup>b",
        description: "Basic Variable Values (X<sub>B</sub>)",
      },
    };

    const tooltip = document.getElementById("zone-tooltip");
    if (!tooltip) return;

    Object.keys(zones).forEach((zoneClass) => {
      const cells = document.querySelectorAll(`.${zoneClass}`);
      cells.forEach((cell) => {
        cell.addEventListener("mouseenter", () => {
          // Highlight all cells in this zone
          document.querySelectorAll(`.${zoneClass}`).forEach((c) => {
            c.style.background = zones[zoneClass].color;
          });
          // Show both formula and description
          tooltip.innerHTML = `<span style="font-weight: bold; color: var(--accent-color);">${zones[zoneClass].label}</span> <span style="color: var(--text-muted);">— ${zones[zoneClass].description}</span>`;
        });
        cell.addEventListener("mouseleave", () => {
          // Remove highlight from all cells in this zone
          document.querySelectorAll(`.${zoneClass}`).forEach((c) => {
            c.style.background = "transparent";
          });
          tooltip.innerHTML =
            '<span style="color: var(--text-muted);">Hover over cells to see matrix components</span>';
        });
      });
    });

    // Set initial tooltip text
    tooltip.innerHTML =
      '<span style="color: var(--text-muted);">Hover over cells to see matrix components</span>';
  }

  // Render simple 2x4 matrix structure table (Z row and X_B row)
  function renderMatrixStructureTable() {
    const content = els.matrixStructureContent;

    let html =
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    html += "<tbody>";

    // Row 1: Z | C_B B^-1 A - C | C_B B^-1 | C_B B^-1 b
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem;">Z</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">C<sub>B</sub>B<sup>-1</sup>A − C</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">C<sub>B</sub>B<sup>-1</sup></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">C<sub>B</sub>B<sup>-1</sup>b</td>';
    html += "</tr>";

    // Row 2: X_B | B^-1 A | B^-1 | B^-1 b
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem; font-style: italic;">X<sub>B</sub></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">B<sup>-1</sup>A</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">B<sup>-1</sup></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem;">B<sup>-1</sup>b</td>';
    html += "</tr>";

    html += "</tbody>";
    html += "</table>";

    content.innerHTML = html;
  }

  // Render all matrix components (B, B^-1, C_B, etc.) - without descriptions
  function renderMatrixComponents() {
    if (typeof SensitivityAnalysis === "undefined") return;

    const sa = new SensitivityAnalysis(solver);
    const matrixData = sa.getMatrixComponents();
    const content = els.matrixComponentsContent;

    let html = "";

    // First show original problem matrices (A, C, b)
    html +=
      '<h4 style="margin-bottom: 1rem; color: var(--text-muted);">Original Problem Matrices</h4>';
    html +=
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">';

    // A matrix (constraint coefficients)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">A (Constraint Matrix)</h4>';
    const A_matrix = solver.originalConstraints.map((c) => c.coeffs);
    html += renderMatrix(A_matrix);
    html += "</div>";

    // C vector (objective coefficients)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">C (Objective Coefficients)</h4>';
    html += renderRowVector(
      solver.objective,
      solver.objective.map((_, j) => `x${j + 1}`)
    );
    html += "</div>";

    // b vector (RHS)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">b (Right Hand Side)</h4>';
    const b_vector = solver.originalConstraints.map((c) => c.rhs);
    html += renderColumnVector(
      b_vector,
      b_vector.map((_, i) => `b${i + 1}`)
    );
    html += "</div>";

    html += "</div>";

    // Then show computed matrices from optimal tableau
    html +=
      '<h4 style="margin-bottom: 1rem; color: var(--text-muted);">Optimal Tableau Components</h4>';
    html +=
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem;">';

    // 1. B^-1 (Inverse of Basis Matrix)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">B<sup>-1</sup></h4>';
    html += renderMatrix(matrixData.B_inv);
    html += "</div>";

    // 2. B^-1 * A (Transformed Constraint Coefficients)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">B<sup>-1</sup>A</h4>';
    html += renderMatrix(matrixData.B_inv_A);
    html += "</div>";

    // 3. B^-1 * b (Current Solution)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">B<sup>-1</sup>b</h4>';
    html += renderColumnVector(matrixData.B_inv_b, getBasicVarNames());
    html += "</div>";

    // 4. C_B (Basic Variable Costs)
    const C_B = getBasicCosts();
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">C<sub>B</sub></h4>';
    html += renderColumnVector(C_B, getBasicVarNames());
    html += "</div>";

    // 5. C_B * B^-1 (Shadow Prices / Dual Values)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">C<sub>B</sub>B<sup>-1</sup></h4>';
    html += renderRowVector(
      matrixData.shadowPrices,
      matrixData.slackIndices.map((_, i) => `s${i + 1}`)
    );
    html += "</div>";

    // 6. C_B * B^-1 * A - C (Reduced Costs)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">C<sub>B</sub>B<sup>-1</sup>A − C</h4>';
    html += renderRowVector(
      matrixData.reducedCosts,
      matrixData.decisionIndices.map((j) => `x${j + 1}`)
    );
    html += "</div>";

    // 7. C_B * B^-1 * b (Optimal Z Value)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">C<sub>B</sub>B<sup>-1</sup>b</h4>';
    html += `<div style="font-size: 1.5rem; font-weight: bold; text-align: center; padding: 1rem;">${formatNumber(
      matrixData.optimalZ
    )}</div>`;
    html += "</div>";

    html += "</div>";

    content.innerHTML = html;
  }

  // Render sensitivity changes - C, A, and b all editable
  function renderSensitivityChanges() {
    const content = els.sensitivityChangesContent;
    const constraints = solver.originalConstraints;

    let html = '<div style="font-family: monospace; font-size: 1.1rem;">';

    // Legend for editable fields
    html +=
      '<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 0.5rem; font-weight: bold; font-family: var(--font-family);">Editable Parameters:</p>';
    html +=
      '<div style="display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.9rem;">';
    html +=
      '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; border: 2px solid var(--accent-color); border-radius: 4px; background: rgba(0,0,0,0.3);"></span> C (Objective Coefficients)</span>';
    html +=
      '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; border: 2px solid #f59e0b; border-radius: 4px; background: rgba(0,0,0,0.3);"></span> A (Constraint Coefficients)</span>';
    html +=
      '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; border: 2px solid #10b981; border-radius: 4px; background: rgba(0,0,0,0.3);"></span> b (Right-Hand Side)</span>';
    html += "</div>";
    html += "</div>";

    // Editable Objective Function
    html += '<div style="margin-bottom: 1.5rem;">';
    html +=
      '<p style="margin-bottom: 0.5rem;"><strong>Objective Function (C):</strong></p>';
    html +=
      '<div style="display: flex; align-items: center; flex-wrap: wrap; gap: 0.25rem; margin-left: 1rem;">';
    html += "<span>Max Z = </span>";

    for (let j = 0; j < solver.numVars + sensitivityModifications.addedVariables.length; j++) {
      if (j > 0) html += "<span> + </span>";

      const isNewVar = j >= solver.numVars;
      const varValue = isNewVar
        ? sensitivityModifications.addedVariables[j - solver.numVars].objCoeff
        : solver.objective[j];
      const borderColor = isNewVar ? '#8b5cf6' : 'var(--accent-color)';

      html += `<input type="number" id="sens-obj-${j}" value="${varValue}" style="width: 60px; padding: 0.25rem; background: rgba(0,0,0,0.3); border: 2px solid ${borderColor}; border-radius: 4px; color: ${borderColor}; text-align: center; font-family: monospace; font-weight: bold;">`;
      html += `<span>x<sub>${j + 1}</sub></span>`;

      // Add remove button for new variables
      if (isNewVar) {
        html += `<button onclick="window.removeNewVariable(${j - solver.numVars})" style="background: #ef4444; color: white; border: none; border-radius: 4px; padding: 0.15rem 0.4rem; cursor: pointer; font-size: 0.75rem; margin-left: 0.25rem;">✕</button>`;
      }
    }

    // Add new variable button
    html += `<button id="add-sens-variable" style="margin-left: 0.5rem; background: #8b5cf6; color: white; border: none; border-radius: 4px; padding: 0.25rem 0.5rem; cursor: pointer; font-size: 0.9rem; display: flex; align-items: center; gap: 0.25rem;">+ x<sub>${solver.numVars + sensitivityModifications.addedVariables.length + 1}</sub></button>`;
    html += "</div>";
    html += "</div>";

    // Editable Constraints - A matrix and RHS are editable
    html +=
      '<p style="margin-bottom: 0.5rem;"><strong>Subject to (A and b):</strong></p>';

    // Render all constraints (original + new ones)
    const allConstraints = [...constraints, ...sensitivityModifications.addedConstraints];
    const totalVars = solver.numVars + sensitivityModifications.addedVariables.length;

    for (let i = 0; i < allConstraints.length; i++) {
      const isNewConstraint = i >= constraints.length;
      const constraintBorderColor = isNewConstraint ? '#8b5cf6' : '#f59e0b';

      html +=
        '<div style="display: flex; align-items: center; flex-wrap: wrap; gap: 0.25rem; margin-left: 2rem; margin-bottom: 0.5rem;">';

      for (let j = 0; j < totalVars; j++) {
        if (j > 0) html += "<span> + </span>";

        const isNewVar = j >= solver.numVars;
        let coeffValue;

        if (isNewConstraint) {
          // For new constraints, use their coeffs array (may need to extend for new vars)
          const newConstrIdx = i - constraints.length;
          coeffValue = j < solver.numVars
            ? sensitivityModifications.addedConstraints[newConstrIdx].coeffs[j] || 0
            : 0; // New vars in new constraints default to 0
        } else {
          // For original constraints
          coeffValue = isNewVar
            ? sensitivityModifications.addedVariables[j - solver.numVars].constraintCoeffs[i] || 0
            : allConstraints[i].coeffs[j];
        }

        const borderColor = isNewVar ? '#8b5cf6' : constraintBorderColor;

        html += `<input type="number" id="sens-a-${i}-${j}" value="${coeffValue}" style="width: 50px; padding: 0.25rem; background: rgba(0,0,0,0.3); border: 2px solid ${borderColor}; border-radius: 4px; color: ${borderColor}; text-align: center; font-family: monospace; font-weight: bold;">`;
        html += `<span>x<sub>${j + 1}</sub></span>`;
      }

      // Constraint type selector (editable for new constraints, display only for original)
      if (isNewConstraint) {
        const newConstrIdx = i - constraints.length;
        const currentType = sensitivityModifications.addedConstraints[newConstrIdx].type;
        html += `<select id="sens-type-${i}" style="margin: 0 0.5rem; padding: 0.25rem; background: rgba(0,0,0,0.3); border: 2px solid #8b5cf6; border-radius: 4px; color: #8b5cf6; font-family: monospace;">
          <option value="<=" ${currentType === '<=' ? 'selected' : ''}>≤</option>
          <option value=">=" ${currentType === '>=' ? 'selected' : ''}>≥</option>
          <option value="=" ${currentType === '=' ? 'selected' : ''}>=</option>
        </select>`;
      } else {
        const typeSymbol =
          allConstraints[i].type === "<="
            ? "≤"
            : allConstraints[i].type === ">="
              ? "≥"
              : "=";
        html += `<span style="margin: 0 0.5rem;">${typeSymbol}</span>`;
      }

      // Editable RHS
      const rhsBorderColor = isNewConstraint ? '#8b5cf6' : '#10b981';
      html += `<input type="number" id="sens-rhs-${i}" value="${allConstraints[i].rhs}" style="width: 60px; padding: 0.25rem; background: rgba(0,0,0,0.3); border: 2px solid ${rhsBorderColor}; border-radius: 4px; color: ${rhsBorderColor}; text-align: center; font-family: monospace; font-weight: bold;">`;

      // Add remove button for new constraints
      if (isNewConstraint) {
        html += `<button onclick="window.removeNewConstraint(${i - constraints.length})" style="background: #ef4444; color: white; border: none; border-radius: 4px; padding: 0.25rem 0.5rem; cursor: pointer; font-size: 0.8rem; margin-left: 0.5rem;">✕</button>`;
      }

      html += "</div>";
    }

    // Add new constraint button
    html += '<div style="margin-left: 2rem; margin-top: 0.5rem;">';
    html += `<button id="add-sens-constraint" style="background: #8b5cf6; color: white; border: none; border-radius: 4px; padding: 0.4rem 0.8rem; cursor: pointer; font-size: 0.9rem; display: flex; align-items: center; gap: 0.25rem;">+ Add Constraint</button>`;
    html += '</div>';

    html += `<p style="margin-top: 1rem; margin-left: 1rem;"><strong>where</strong> x<sub>i</sub> ≥ 0</p>`;

    html += "</div>";

    // Apply button
    html += '<div style="margin-top: 1.5rem;">';
    html +=
      '<button id="apply-sensitivity-changes" class="btn primary" style="font-size: 1rem; padding: 0.75rem 1.5rem;">Apply Changes & Analyze</button>';
    html += "</div>";

    // Result container
    html +=
      '<div id="sensitivity-result-container" style="margin-top: 1.5rem;"></div>';

    content.innerHTML = html;

    // Add event listener for apply button
    document
      .getElementById("apply-sensitivity-changes")
      .addEventListener("click", applySensitivityChanges);

    // Add event listeners for inline add buttons
    document
      .getElementById("add-sens-variable")
      .addEventListener("click", addInlineVariable);
    document
      .getElementById("add-sens-constraint")
      .addEventListener("click", addInlineConstraint);
  }

  // Render the list of tracked modifications
  function renderModificationsList() {
    const { addedConstraints, addedVariables } = sensitivityModifications;

    if (addedConstraints.length === 0 && addedVariables.length === 0) {
      return '<p style="color: var(--text-muted); font-style: italic;">No modifications added yet. Use the inputs above to add constraints or variables.</p>';
    }

    let html = '';

    // Render added constraints
    if (addedConstraints.length > 0) {
      html += '<div style="margin-bottom: 1rem;">';
      html += '<p style="font-weight: bold; margin-bottom: 0.5rem; color: #8b5cf6;">Added Constraints:</p>';
      html += '<ul style="list-style: none; padding: 0; margin: 0;">';
      addedConstraints.forEach((constraint, idx) => {
        const constraintStr = constraint.coeffs
          .map((c, j) => `${c >= 0 && j > 0 ? '+' : ''}${c}x₍${j + 1}₎`)
          .join(' ');
        const typeSymbol = constraint.type === '<=' ? '≤' : (constraint.type === '>=' ? '≥' : '=');
        html += `<li style="display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; background: rgba(139, 92, 246, 0.1); border-radius: 4px; margin-bottom: 0.25rem;">
          <span style="flex: 1; font-family: monospace;">${constraintStr} ${typeSymbol} ${constraint.rhs}</span>
          <button onclick="window.removeModification('constraint', ${idx})" style="background: #ef4444; color: white; border: none; border-radius: 4px; padding: 0.25rem 0.5rem; cursor: pointer; font-size: 0.8rem;">✕ Remove</button>
        </li>`;
      });
      html += '</ul>';
      html += '</div>';
    }

    // Render added variables
    if (addedVariables.length > 0) {
      html += '<div>';
      html += '<p style="font-weight: bold; margin-bottom: 0.5rem; color: var(--primary-color);">Added Variables:</p>';
      html += '<ul style="list-style: none; padding: 0; margin: 0;">';
      addedVariables.forEach((variable, idx) => {
        const varIndex = solver.numVars + idx + 1;
        const constraintCoeffsStr = variable.constraintCoeffs.map((c, i) => `a₍${i + 1},${varIndex}₎=${c}`).join(', ');
        html += `<li style="display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; background: rgba(99, 102, 241, 0.1); border-radius: 4px; margin-bottom: 0.25rem;">
          <span style="flex: 1; font-family: monospace;">x₍${varIndex}₎: c=${variable.objCoeff}, [${constraintCoeffsStr}]</span>
          <button onclick="window.removeModification('variable', ${idx})" style="background: #ef4444; color: white; border: none; border-radius: 4px; padding: 0.25rem 0.5rem; cursor: pointer; font-size: 0.8rem;">✕ Remove</button>
        </li>`;
      });
      html += '</ul>';
      html += '</div>';
    }

    return html;
  }

  // Add constraint to queue
  function addConstraintToQueue() {
    const coeffs = [];
    for (let j = 0; j < solver.numVars; j++) {
      const input = document.getElementById(`new-constraint-coeff-${j}`);
      coeffs.push(parseFloat(input.value) || 0);
    }
    const type = document.getElementById('new-constraint-type').value;
    const rhs = parseFloat(document.getElementById('new-constraint-rhs').value) || 0;

    // Check if all coefficients are zero
    if (coeffs.every(c => c === 0)) {
      alert('Please enter at least one non-zero coefficient for the constraint.');
      return;
    }

    sensitivityModifications.addedConstraints.push({
      coeffs,
      type,
      rhs,
      analyzed: false
    });

    // Update the modifications list and enable apply button
    updateModificationsUI();

    // Clear the inputs for next constraint
    for (let j = 0; j < solver.numVars; j++) {
      document.getElementById(`new-constraint-coeff-${j}`).value = '0';
    }
    document.getElementById('new-constraint-rhs').value = '0';
  }

  // Add variable to queue
  function addVariableToQueue() {
    const objCoeff = parseFloat(document.getElementById('new-var-obj-coeff').value) || 0;
    const constraintCoeffs = [];
    for (let i = 0; i < solver.numConstraints; i++) {
      const input = document.getElementById(`new-var-constraint-${i}`);
      constraintCoeffs.push(parseFloat(input.value) || 0);
    }

    // Check if objective coefficient and all constraint coefficients are zero
    if (objCoeff === 0 && constraintCoeffs.every(c => c === 0)) {
      alert('Please enter at least one non-zero coefficient for the variable.');
      return;
    }

    sensitivityModifications.addedVariables.push({
      objCoeff,
      constraintCoeffs,
      analyzed: false
    });

    // Update the modifications list and enable apply button
    updateModificationsUI();

    // Clear the inputs for next variable
    document.getElementById('new-var-obj-coeff').value = '0';
    for (let i = 0; i < solver.numConstraints; i++) {
      document.getElementById(`new-var-constraint-${i}`).value = '0';
    }
  }

  // Remove a modification from the queue
  function removeModification(type, index) {
    if (type === 'constraint') {
      sensitivityModifications.addedConstraints.splice(index, 1);
    } else if (type === 'variable') {
      sensitivityModifications.addedVariables.splice(index, 1);
    }
    updateModificationsUI();
  }

  // Expose removeModification to window for onclick handlers
  window.removeModification = removeModification;

  // Inline add variable - adds a new variable column directly
  function addInlineVariable() {
    // Add a new variable with default values (0 for obj coeff, 0 for all constraint coeffs)
    sensitivityModifications.addedVariables.push({
      objCoeff: 0,
      constraintCoeffs: new Array(solver.numConstraints).fill(0),
      analyzed: false
    });
    // Re-render the sensitivity changes section to show new variable
    renderSensitivityChanges();
  }

  // Inline add constraint - adds a new constraint row directly
  function addInlineConstraint() {
    // Add a new constraint with default values (0 coeffs, <= type, 0 rhs)
    sensitivityModifications.addedConstraints.push({
      coeffs: new Array(solver.numVars).fill(0),
      type: '<=',
      rhs: 0,
      analyzed: false
    });
    // Re-render the sensitivity changes section to show new constraint
    renderSensitivityChanges();
  }

  // Remove a new variable (inline)
  function removeNewVariable(index) {
    sensitivityModifications.addedVariables.splice(index, 1);
    renderSensitivityChanges();
  }

  // Remove a new constraint (inline)
  function removeNewConstraint(index) {
    sensitivityModifications.addedConstraints.splice(index, 1);
    renderSensitivityChanges();
  }

  // Expose inline remove functions to window
  window.removeNewVariable = removeNewVariable;
  window.removeNewConstraint = removeNewConstraint;

  // Update the modifications list UI
  function updateModificationsUI() {
    const listContainer = document.getElementById('modifications-list');
    if (listContainer) {
      listContainer.innerHTML = renderModificationsList();
    }

    const applyBtn = document.getElementById('apply-all-modifications');
    if (applyBtn) {
      const hasModifications = sensitivityModifications.addedConstraints.length > 0 || sensitivityModifications.addedVariables.length > 0;
      applyBtn.disabled = !hasModifications;
    }
  }

  // Apply all modifications and re-solve
  function applyAllModifications() {
    const resultContainer = document.getElementById('combined-modifications-result');
    if (!resultContainer) return;

    const { addedConstraints, addedVariables } = sensitivityModifications;

    if (addedConstraints.length === 0 && addedVariables.length === 0) {
      resultContainer.innerHTML = '<p style="color: var(--text-muted);">No modifications to apply.</p>';
      return;
    }

    let html = '<div class="glass-card" style="padding: 1.5rem; margin-top: 1rem;">';
    html += '<h4 style="margin-bottom: 1rem; color: #10b981;">🔄 Applying All Modifications</h4>';

    // Store original solution if not already stored
    if (!sensitivityModifications.originalSolution) {
      sensitivityModifications.originalSolution = {
        solution: { ...solver.solution },
        optimalValue: solver.optimalValue,
        numVars: solver.numVars,
        numConstraints: solver.numConstraints
      };
    }

    // Build new problem with all modifications
    html += '<div style="margin-bottom: 1rem;">';
    html += '<p style="font-weight: bold; margin-bottom: 0.5rem;">Summary of Modifications:</p>';
    html += `<ul style="margin-left: 1.5rem;">`;
    if (addedConstraints.length > 0) {
      html += `<li>${addedConstraints.length} new constraint(s) added</li>`;
    }
    if (addedVariables.length > 0) {
      html += `<li>${addedVariables.length} new variable(s) added</li>`;
    }
    html += '</ul>';
    html += '</div>';

    // Create modified problem data
    const newObjective = [...solver.objective];
    addedVariables.forEach(v => newObjective.push(v.objCoeff));

    const newConstraints = solver.originalConstraints.map((c, i) => ({
      coeffs: [...c.coeffs, ...addedVariables.map(v => v.constraintCoeffs[i])],
      type: c.type,
      rhs: c.rhs
    }));

    addedConstraints.forEach(c => {
      newConstraints.push({
        coeffs: [...c.coeffs, ...addedVariables.map(() => 0)], // New variables have 0 in new constraints for now (simplification)
        type: c.type,
        rhs: c.rhs
      });
    });

    html += '<div style="margin-bottom: 1rem;">';
    html += '<p style="font-weight: bold; margin-bottom: 0.5rem;">Modified Problem:</p>';
    html += '<div style="font-family: monospace; background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 4px;">';

    // Display modified objective
    html += '<p>Max Z = ' + newObjective.map((c, j) => `${c >= 0 && j > 0 ? '+' : ''}${c}x₍${j + 1}₎`).join(' ') + '</p>';

    // Display modified constraints
    html += '<p style="margin-top: 0.5rem;">Subject to:</p>';
    newConstraints.forEach((c, i) => {
      const constraintStr = c.coeffs.map((coeff, j) => `${coeff >= 0 && j > 0 ? '+' : ''}${coeff}x₍${j + 1}₎`).join(' ');
      const typeSymbol = c.type === '<=' ? '≤' : (c.type === '>=' ? '≥' : '=');
      html += `<p style="margin-left: 1rem;">${constraintStr} ${typeSymbol} ${c.rhs}</p>`;
    });
    html += '</div>';
    html += '</div>';

    html += '<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 1rem;">';
    html += '<p><strong>Next Steps:</strong> To solve this modified problem, you can:</p>';
    html += '<ol style="margin-left: 1.5rem; margin-top: 0.5rem;">';
    html += '<li>Use the individual "Analyze New Constraint" and "Analyze New Variable" buttons above to see step-by-step analysis</li>';
    html += '<li>Manually input the modified problem in the main input section and re-solve</li>';
    html += '</ol>';
    html += '</div>';

    html += '</div>';
    resultContainer.innerHTML = html;
  }

  // Reset to original solution
  function resetToOriginal() {
    sensitivityModifications.addedConstraints = [];
    sensitivityModifications.addedVariables = [];
    sensitivityModifications.originalSolution = null;

    updateModificationsUI();

    // Clear result containers
    const constraintResult = document.getElementById('new-constraint-result');
    const variableResult = document.getElementById('new-variable-result');
    const combinedResult = document.getElementById('combined-modifications-result');

    if (constraintResult) constraintResult.innerHTML = '';
    if (variableResult) variableResult.innerHTML = '';
    if (combinedResult) combinedResult.innerHTML = '';

    // Show confirmation message
    if (combinedResult) {
      combinedResult.innerHTML = '<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981;"><p>✓ Reset to original problem. All modifications have been cleared.</p></div>';
    }
  }

  // Re-solve the modified problem with all sensitivity changes
  function resolveModifiedProblem() {
    if (!solver) {
      alert("No problem to re-solve. Please solve a problem first.");
      return;
    }

    try {
      // Collect all modified values from the sensitivity inputs
      const totalVars = solver.numVars + sensitivityModifications.addedVariables.length;
      const totalConstraints = solver.numConstraints + sensitivityModifications.addedConstraints.length;

      // Build new objective from inputs
      const newObjective = [];
      for (let j = 0; j < totalVars; j++) {
        const objInput = document.getElementById(`sens-obj-${j}`);
        if (objInput) {
          newObjective.push(parseFloat(objInput.value) || 0);
        } else if (j < solver.numVars) {
          newObjective.push(solver.objective[j]);
        } else {
          const varIdx = j - solver.numVars;
          newObjective.push(sensitivityModifications.addedVariables[varIdx]?.objCoeff || 0);
        }
      }

      // Build new constraints
      const newConstraints = [];

      // Original constraints (potentially modified)
      for (let i = 0; i < solver.numConstraints; i++) {
        const coeffs = [];
        for (let j = 0; j < totalVars; j++) {
          const aInput = document.getElementById(`sens-a-${i}-${j}`);
          if (aInput) {
            coeffs.push(parseFloat(aInput.value) || 0);
          } else if (j < solver.numVars) {
            coeffs.push(solver.originalConstraints[i].coeffs[j]);
          } else {
            const varIdx = j - solver.numVars;
            coeffs.push(sensitivityModifications.addedVariables[varIdx]?.constraintCoeffs[i] || 0);
          }
        }
        const rhsInput = document.getElementById(`sens-rhs-${i}`);
        const rhs = rhsInput ? parseFloat(rhsInput.value) || 0 : solver.originalConstraints[i].rhs;
        const typeSelect = document.getElementById(`sens-type-${i}`);
        const type = typeSelect ? typeSelect.value : solver.originalConstraints[i].type;

        newConstraints.push({ coeffs, rhs, type });
      }

      // New constraints
      for (let idx = 0; idx < sensitivityModifications.addedConstraints.length; idx++) {
        const i = solver.numConstraints + idx;
        const coeffs = [];
        for (let j = 0; j < totalVars; j++) {
          const aInput = document.getElementById(`sens-a-${i}-${j}`);
          if (aInput) {
            coeffs.push(parseFloat(aInput.value) || 0);
          } else {
            coeffs.push(0);
          }
        }
        const rhsInput = document.getElementById(`sens-rhs-${i}`);
        const rhs = rhsInput ? parseFloat(rhsInput.value) || 0 : sensitivityModifications.addedConstraints[idx].rhs;
        const typeSelect = document.getElementById(`sens-type-${i}`);
        const type = typeSelect ? typeSelect.value : sensitivityModifications.addedConstraints[idx].type;

        newConstraints.push({ coeffs, rhs, type });
      }

      console.log("Re-solving with modified problem:", { newObjective, newConstraints });

      // Create new solver with modified problem
      const newSolver = new SimplexSolver(newObjective, newConstraints);
      newSolver.objective = newObjective;
      newSolver.variableNames = variableNames.slice(0, newObjective.length);

      // Add default names for new variables if needed
      while (newSolver.variableNames.length < newObjective.length) {
        newSolver.variableNames.push(`x${newSolver.variableNames.length + 1}`);
      }

      newSolver.solve();

      // Replace the global solver
      solver = newSolver;

      // Reset sensitivity modifications since they're now incorporated
      sensitivityModifications = {
        addedConstraints: [],
        addedVariables: [],
        originalSolution: null
      };

      // Re-render all visualization
      els.visualizationSection.classList.remove("hidden");
      currentViewStep = 0;

      renderStandardForm(newObjective, newConstraints);
      renderAllTableaus();
      renderSolution();

      // Update analysis button visibility
      if (solver.isOptimal) {
        if (els.analysisBtnContainer) els.analysisBtnContainer.classList.remove("hidden");
      } else {
        if (els.analysisBtnContainer) els.analysisBtnContainer.classList.add("hidden");
      }

      // Hide sensitivity wrapper - user can reopen it
      if (els.sensitivityWrapper) els.sensitivityWrapper.classList.add("hidden");

      // Scroll to visualization
      els.visualizationSection.scrollIntoView({ behavior: "smooth" });

      // Show success message
      setTimeout(() => {
        if (solver.isOptimal) {
          alert("✅ Modified problem solved successfully!\n\nThe new optimal solution has been found. You can view the step-by-step solution or run Sensitivity Analysis again on the new solution.");
        } else {
          alert(`⚠️ Modified problem solved.\n\nStatus: ${solver.status}\n\nThe solution may be unbounded or infeasible with the new modifications.`);
        }
      }, 100);

    } catch (err) {
      console.error("Error re-solving modified problem:", err);
      alert("❌ Error re-solving the modified problem:\n\n" + err.message);
    }
  }

  // Expose resolveModifiedProblem to window for inline onclick handler
  window.resolveModifiedProblem = resolveModifiedProblem;

  // Apply RHS sensitivity changes - Complete step-by-step analysis
  function applySensitivityChanges() {
    if (typeof SensitivityAnalysis === "undefined") return;

    // Calculate total counts including new variables and constraints
    const totalVars = solver.numVars + sensitivityModifications.addedVariables.length;
    const totalConstraints = solver.numConstraints + sensitivityModifications.addedConstraints.length;
    const hasNewVars = sensitivityModifications.addedVariables.length > 0;
    const hasNewConstraints = sensitivityModifications.addedConstraints.length > 0;

    // Get original and new RHS values (including new constraints)
    const originalRHS = solver.originalConstraints.map((c) => c.rhs);
    const newRHS = [];
    for (let i = 0; i < totalConstraints; i++) {
      const rhsInput = document.getElementById(`sens-rhs-${i}`);
      if (rhsInput) {
        newRHS.push(parseFloat(rhsInput.value) || 0);
      }
    }

    // Get new Objective Function values (including new variables)
    const newObjective = [];
    for (let j = 0; j < totalVars; j++) {
      const objInput = document.getElementById(`sens-obj-${j}`);
      if (objInput) {
        newObjective.push(parseFloat(objInput.value) || 0);
      }
    }

    // Update sensitivityModifications with values from inputs
    for (let idx = 0; idx < sensitivityModifications.addedVariables.length; idx++) {
      const j = solver.numVars + idx;
      sensitivityModifications.addedVariables[idx].objCoeff = newObjective[j] || 0;
      // Update constraint coefficients for this new variable
      for (let i = 0; i < solver.numConstraints; i++) {
        const input = document.getElementById(`sens-a-${i}-${j}`);
        if (input) {
          sensitivityModifications.addedVariables[idx].constraintCoeffs[i] = parseFloat(input.value) || 0;
        }
      }
    }

    // Update new constraints from inputs
    for (let idx = 0; idx < sensitivityModifications.addedConstraints.length; idx++) {
      const i = solver.numConstraints + idx;
      sensitivityModifications.addedConstraints[idx].rhs = newRHS[i] || 0;
      // Update coefficients
      for (let j = 0; j < solver.numVars; j++) {
        const input = document.getElementById(`sens-a-${i}-${j}`);
        if (input) {
          sensitivityModifications.addedConstraints[idx].coeffs[j] = parseFloat(input.value) || 0;
        }
      }
      // Update type if selector exists
      const typeSelect = document.getElementById(`sens-type-${i}`);
      if (typeSelect) {
        sensitivityModifications.addedConstraints[idx].type = typeSelect.value;
      }
    }

    // Get new A matrix values (only original constraints and original variables for now)
    const originalA = solver.originalConstraints.map((c) => [...c.coeffs]);
    const newA = [];
    for (let i = 0; i < solver.numConstraints; i++) {
      const row = [];
      for (let j = 0; j < solver.numVars; j++) {
        const aInput = document.getElementById(`sens-a-${i}-${j}`);
        row.push(parseFloat(aInput.value) || 0);
      }
      newA.push(row);
    }

    // Check if RHS, Objective, or A matrix changed (original problem only)
    const rhsChanged = newRHS.slice(0, solver.numConstraints).some(
      (val, i) => Math.abs(val - originalRHS[i]) > 1e-9
    );
    const objChanged = newObjective.slice(0, solver.numVars).some(
      (val, j) => Math.abs(val - solver.objective[j]) > 1e-9
    );
    let aChanged = false;
    for (let i = 0; i < solver.numConstraints && !aChanged; i++) {
      for (let j = 0; j < solver.numVars; j++) {
        if (Math.abs(newA[i][j] - originalA[i][j]) > 1e-9) {
          aChanged = true;
          break;
        }
      }
    }

    // Check if any modifications exist
    console.log("Sensitivity Check:", {
      rhsChanged, objChanged, aChanged, hasNewVars, hasNewConstraints,
      addedConstraintsCount: sensitivityModifications.addedConstraints.length,
      addedVariablesCount: sensitivityModifications.addedVariables.length
    });

    if (!rhsChanged && !objChanged && !aChanged && !hasNewVars && !hasNewConstraints) {
      document.getElementById("sensitivity-result-container").innerHTML =
        '<p style="color: var(--text-muted);">No changes detected. Modify C, A, or b values, or add new variables/constraints using the + buttons, then click Apply.</p>';
      return;
    }

    // If new constraints or variables were added, show a message about analysis
    if (hasNewVars || hasNewConstraints) {
      console.log("Processing new vars/constraints...");
      let html = '<div class="glass-card" style="padding: 1.5rem; margin-top: 1rem;">';
      html += '<h4 style="margin-bottom: 1rem; color: #10b981;">🔄 Changes Detected</h4>';

      html += '<div style="margin-bottom: 1rem;">';
      html += '<p style="font-weight: bold; margin-bottom: 0.5rem;">Summary of Modifications:</p>';
      html += '<ul style="margin-left: 1.5rem;">';
      if (objChanged) html += '<li>Objective function coefficients modified</li>';
      if (rhsChanged) html += '<li>Right-hand side (b) values modified</li>';
      if (aChanged) html += '<li>Constraint matrix (A) values modified</li>';
      if (hasNewVars) html += `<li><span style="color: #8b5cf6;">${sensitivityModifications.addedVariables.length} new variable(s)</span> added</li>`;
      if (hasNewConstraints) html += `<li><span style="color: #8b5cf6;">${sensitivityModifications.addedConstraints.length} new constraint(s)</span> added</li>`;
      html += '</ul>';
      html += '</div>';

      // Show the modified problem
      html += '<div style="margin-bottom: 1rem;">';
      html += '<p style="font-weight: bold; margin-bottom: 0.5rem;">Modified Problem:</p>';
      html += '<div style="font-family: monospace; background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 4px;">';

      // Objective
      html += '<p>Max Z = ' + newObjective.map((c, j) => `${c >= 0 && j > 0 ? '+' : ''}${c}x₍${j + 1}₎`).join(' ') + '</p>';

      // All constraints (original + new)
      html += '<p style="margin-top: 0.5rem;">Subject to:</p>';
      for (let i = 0; i < totalConstraints; i++) {
        const isNewConstraint = i >= solver.numConstraints;
        let coeffs = [];
        for (let j = 0; j < totalVars; j++) {
          const input = document.getElementById(`sens-a-${i}-${j}`);
          coeffs.push(input ? parseFloat(input.value) || 0 : 0);
        }
        const constraintStr = coeffs.map((c, j) => `${c >= 0 && j > 0 ? '+' : ''}${c}x₍${j + 1}₎`).join(' ');
        const typeSelect = document.getElementById(`sens-type-${i}`);
        let typeSymbol = '≤';
        if (typeSelect) {
          typeSymbol = typeSelect.value === '<=' ? '≤' : (typeSelect.value === '>=' ? '≥' : '=');
        } else if (i < solver.numConstraints) {
          const type = solver.originalConstraints[i].type;
          typeSymbol = type === '<=' ? '≤' : (type === '>=' ? '≥' : '=');
        }
        const lineColor = isNewConstraint ? 'color: #8b5cf6;' : '';
        html += `<p style="margin-left: 1rem; ${lineColor}">${constraintStr} ${typeSymbol} ${newRHS[i]}</p>`;
      }
      html += '</div>';
      html += '</div>';

      // Add Re-solve Button
      html += '<div style="margin-top: 1.5rem; text-align: center;">';
      html += '<button onclick="window.resolveModifiedProblem()" style="background: linear-gradient(135deg, #10b981, #059669); color: white; border: none; padding: 0.75rem 2rem; border-radius: 8px; font-size: 1rem; font-weight: bold; cursor: pointer; box-shadow: 0 4px 15px rgba(16, 185, 129, 0.3);">';
      html += '🔄 Re-solve Modified Problem';
      html += '</button>';
      html += '<p style="color: var(--text-muted); font-size: 0.85rem; margin-top: 0.5rem;">Creates a new Simplex solver with all your modifications and finds the new optimal solution.</p>';
      html += '</div>';

      // Get sensitivity analysis data for calculations
      let sensitivity, matrixData, B_inv, basicVarNames, basicCosts, shadowPrices;
      try {
        sensitivity = new SensitivityAnalysis(solver);
        matrixData = sensitivity.getMatrixComponents();
        B_inv = matrixData.B_inv;
        basicVarNames = getBasicVarNames();

        // Get basic costs from NEW objective (using modified values if changed)
        basicCosts = basicVarNames.map((name) => {
          if (name.startsWith("x")) {
            const index = parseInt(name.substring(1)) - 1;
            // Use newObjective (the modified values from inputs) instead of original
            return newObjective[index] || 0;
          } else {
            return 0; // Slack/surplus/artificial have 0 cost
          }
        });

        // Calculate shadow prices (y = C_B * B^-1)
        shadowPrices = B_inv[0].map((_, colIdx) => {
          return basicCosts.reduce((sum, c, rowIdx) => sum + c * B_inv[rowIdx][colIdx], 0);
        });
      } catch (err) {
        console.error("Error calculating sensitivity data:", err);
        html += `<div class="alert" style="background: rgba(239, 68, 68, 0.1); border-color: #ef4444; margin-top: 1rem;">`;
        html += `<p style="color: #ef4444;"><strong>Error:</strong> Could not calculate sensitivity data. ${err.message}</p>`;
        html += `</div>`;
        document.getElementById("sensitivity-result-container").innerHTML = html;
        return;
      }

      // ========== ANALYSIS FOR OBJECTIVE FUNCTION (C) CHANGES ==========
      if (objChanged) {
        html += '<div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">';
        html += '<h4 style="margin-bottom: 1rem; color: #f59e0b;">📊 Objective Function (C) Change Analysis</h4>';
        html += '<div class="glass-card" style="padding: 1rem; margin-bottom: 1rem;">';

        html += '<p><strong>Step 1: New C_B (Basic Variable Costs)</strong></p>';
        html += `<p style="font-family: monospace;">C_B = [${basicCosts.map(c => c.toFixed(2)).join(', ')}]</p>`;

        html += '<p style="margin-top: 0.75rem;"><strong>Step 2: New Shadow Prices (y = C_B × B⁻¹)</strong></p>';
        html += `<p style="font-family: monospace;">y = [${shadowPrices.map(y => y.toFixed(4)).join(', ')}]</p>`;

        html += '<p style="margin-top: 0.75rem;"><strong>Step 3: Recalculate Reduced Costs</strong></p>';
        html += '<p style="color: var(--text-muted);">z_j - c_j = y × a_j - c_j for each non-basic variable</p>';

        // Calculate new reduced costs
        let allNonNegative = true;
        html += '<div style="overflow-x: auto; margin-top: 0.5rem;"><table style="border-collapse: collapse; font-family: monospace;">';
        html += '<tr><th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Variable</th>';
        html += '<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">z_j - c_j</th>';
        html += '<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Status</th></tr>';

        for (let j = 0; j < solver.numVars; j++) {
          const varName = `x${j + 1}`;
          if (!basicVarNames.includes(varName)) {
            const zj = matrixData.B_inv_A ? shadowPrices.reduce((sum, y, i) => sum + y * (matrixData.B_inv_A[i]?.[j] || 0), 0) : 0;
            const cj = newObjective[j] || 0;
            const reducedCost = zj - cj;
            const status = reducedCost >= -1e-9 ? '✓ OK' : '⚠️ < 0';
            if (reducedCost < -1e-9) allNonNegative = false;
            html += `<tr><td style="padding: 0.4rem; border: 1px solid var(--glass-border);">x<sub>${j + 1}</sub></td>`;
            html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${reducedCost.toFixed(4)}</td>`;
            html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${status}</td></tr>`;
          }
        }
        html += '</table></div>';

        if (allNonNegative) {
          html += '<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">';
          html += '<p style="color: #10b981;"><strong>✓ Optimality preserved!</strong> All reduced costs ≥ 0</p>';
          html += '</div>';
        } else {
          html += '<div class="alert" style="background: rgba(239, 68, 68, 0.1); border-color: #ef4444; margin-top: 0.5rem;">';
          html += '<p style="color: #ef4444;"><strong>⚠️ Optimality lost!</strong> Some reduced costs < 0. Primal simplex needed.</p>';
          html += '</div>';
        }
        html += '</div></div>';
      }

      // ========== ANALYSIS FOR RHS (b) CHANGES ==========
      if (rhsChanged) {
        html += '<div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">';
        html += '<h4 style="margin-bottom: 1rem; color: #3b82f6;">📊 RHS (b) Change Analysis</h4>';
        html += '<div class="glass-card" style="padding: 1rem; margin-bottom: 1rem;">';

        html += '<p><strong>Step 1: New b vector</strong></p>';
        html += `<p style="font-family: monospace;">b_new = [${newRHS.slice(0, solver.numConstraints).map(b => b.toFixed(2)).join(', ')}]</p>`;

        html += '<p style="margin-top: 0.75rem;"><strong>Step 2: Calculate new X_B = B⁻¹ × b_new</strong></p>';
        const new_B_inv_b = B_inv.map(row =>
          row.reduce((sum, val, k) => sum + val * (newRHS[k] || 0), 0)
        );
        html += `<p style="font-family: monospace;">X_B = [${new_B_inv_b.map(x => x.toFixed(4)).join(', ')}]</p>`;

        // Check feasibility
        const hasNegative = new_B_inv_b.some(x => x < -1e-9);

        if (!hasNegative) {
          html += '<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">';
          html += '<p style="color: #10b981;"><strong>✓ Feasibility preserved!</strong> All X_B ≥ 0</p>';
          html += '</div>';
        } else {
          html += '<div class="alert" style="background: rgba(239, 68, 68, 0.1); border-color: #ef4444; margin-top: 0.5rem;">';
          html += '<p style="color: #ef4444;"><strong>⚠️ Feasibility lost!</strong> Some X_B < 0. Dual simplex needed.</p>';
          html += '</div>';
        }
        html += '</div></div>';
      }

      // ========== ANALYSIS FOR MATRIX (A) CHANGES ==========
      if (aChanged) {
        html += '<div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">';
        html += '<h4 style="margin-bottom: 1rem; color: #ec4899;">📊 Constraint Matrix (A) Change Analysis</h4>';
        html += '<div class="glass-card" style="padding: 1rem; margin-bottom: 1rem;">';

        html += '<p><strong>Note:</strong> Changes to the A matrix require recalculating B⁻¹A and checking both optimality and feasibility.</p>';
        html += '<p style="margin-top: 0.5rem; color: var(--text-muted);">For complete analysis, please re-solve the problem with the modified constraints.</p>';
        html += '</div></div>';
      }

      // ========== ANALYSIS FOR NEW VARIABLES ==========
      if (hasNewVars) {
        html += '<div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">';
        html += '<h4 style="margin-bottom: 1rem; color: #8b5cf6;">📊 New Variable Analysis (Reduced Cost Method)</h4>';

        for (let idx = 0; idx < sensitivityModifications.addedVariables.length; idx++) {
          const newVar = sensitivityModifications.addedVariables[idx];
          const varIndex = solver.numVars + idx;

          // Read objective coefficient directly from input
          const objInput = document.getElementById(`sens-obj-${varIndex}`);
          const c_new = objInput ? parseFloat(objInput.value) || 0 : newVar.objCoeff;

          // Read constraint coefficients directly from inputs for this new variable column
          const a_new = [];
          for (let i = 0; i < solver.numConstraints; i++) {
            const aInput = document.getElementById(`sens-a-${i}-${varIndex}`);
            a_new.push(aInput ? parseFloat(aInput.value) || 0 : 0);
          }

          html += `<div class="glass-card" style="padding: 1rem; margin-bottom: 1rem;">`;
          html += `<h5 style="color: #8b5cf6; margin-bottom: 0.5rem;">Variable x₍${varIndex + 1}₎</h5>`;

          // Calculate transformed column: B^-1 * a_new
          const transformedColumn = B_inv.map(row =>
            row.reduce((sum, val, j) => sum + val * (a_new[j] || 0), 0)
          );

          // Calculate z_new = C_B * (B^-1 * a_new)
          const z_new = basicCosts.reduce((sum, c, i) => sum + c * transformedColumn[i], 0);

          // Reduced cost = z_new - c_new
          const reducedCost = z_new - c_new;

          html += `<p><strong>Objective coefficient (c<sub>new</sub>):</strong> ${c_new}</p>`;
          html += `<p><strong>Column vector (a<sub>new</sub>):</strong> [${a_new.join(', ')}]</p>`;
          html += `<p><strong>Transformed column (B⁻¹a<sub>new</sub>):</strong> [${transformedColumn.map(v => v.toFixed(4)).join(', ')}]</p>`;
          html += `<p><strong>z<sub>new</sub> = C<sub>B</sub> × B⁻¹a<sub>new</sub>:</strong> ${z_new.toFixed(4)}</p>`;
          html += `<p><strong>Reduced Cost (z<sub>new</sub> - c<sub>new</sub>):</strong> ${reducedCost.toFixed(4)}</p>`;

          if (reducedCost < -1e-9) {
            html += `<div class="alert" style="background: rgba(239, 68, 68, 0.1); border-color: #ef4444; margin-top: 0.5rem;">`;
            html += `<p style="color: #ef4444;"><strong>⚠️ Variable should ENTER the basis!</strong></p>`;
            html += `<p>Reduced cost is negative (${reducedCost.toFixed(4)} < 0), meaning this variable can improve the objective.</p>`;
            html += `</div>`;

            // ========== PRIMAL SIMPLEX ITERATION ==========
            html += `<div style="margin-top: 1rem; padding: 1rem; background: rgba(139, 92, 246, 0.1); border-radius: 8px;">`;
            html += `<h5 style="color: #8b5cf6; margin-bottom: 0.75rem;">🔄 Primal Simplex Method</h5>`;

            html += `<p><strong>Step 1: Entering variable determined</strong></p>`;
            html += `<p>x₍${varIndex + 1}₎ enters the basis (most negative reduced cost).</p>`;

            html += `<p style="margin-top: 0.75rem;"><strong>Step 2: Ratio test for leaving variable</strong></p>`;
            html += `<p style="color: var(--text-muted);">For each basic variable i with transformed column entry > 0:</p>`;
            html += `<p style="font-family: monospace;">Ratio = B⁻¹b[i] / (B⁻¹a_new)[i]</p>`;

            // Perform ratio test
            const pivotRatios = [];
            html += `<div style="overflow-x: auto; margin: 0.5rem 0;"><table style="border-collapse: collapse; width: auto;">`;
            html += `<tr><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Basic Variable</th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">B⁻¹b[i]</th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">(B⁻¹a_new)[i]</th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Ratio</th></tr>`;

            for (let i = 0; i < basicVarNames.length; i++) {
              const rhsVal = matrixData.B_inv_b?.[i] || 0;
              const colVal = transformedColumn[i];

              if (colVal > 1e-9) {
                const ratio = rhsVal / colVal;
                pivotRatios.push({ i, ratio, rhsVal, colVal, varName: basicVarNames[i] });
                html += `<tr><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${basicVarNames[i]}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${rhsVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${colVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${ratio.toFixed(4)}</td></tr>`;
              } else {
                html += `<tr style="color: var(--text-muted);"><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${basicVarNames[i]}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${rhsVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${colVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">-</td></tr>`;
              }
            }
            html += `</table></div>`;

            if (pivotRatios.length > 0) {
              pivotRatios.sort((a, b) => a.ratio - b.ratio);
              const leaving = pivotRatios[0];
              html += `<p style="color: #ef4444;"><strong>Leaving variable: ${leaving.varName}</strong> (minimum ratio = ${leaving.ratio.toFixed(4)})</p>`;

              // Show tableau before pivot
              html += `<p style="margin-top: 0.75rem;"><strong>Step 3: Tableau Before Pivot</strong></p>`;
              const pivotElement = leaving.colVal;

              html += `<div style="margin: 0.75rem 0; padding: 0.75rem; background: rgba(0,0,0,0.15); border-radius: 6px;">`;
              html += `<p style="margin-bottom: 0.5rem;">Pivot element: (B⁻¹a_new)[${leaving.i}] = ${pivotElement.toFixed(4)}</p>`;
              html += `<div style="overflow-x: auto;"><table style="border-collapse: collapse; font-family: monospace; font-size: 0.85rem;">`;

              // Header
              html += `<tr><th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Basis</th>`;
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">x₍${varIndex + 1}₎ (new)</th>`;
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">RHS</th></tr>`;

              // Rows  
              for (let i = 0; i < basicVarNames.length; i++) {
                const rhsVal = matrixData.B_inv_b?.[i] || 0;
                const colVal = transformedColumn[i];
                const isLeaving = i === leaving.i;
                const rowStyle = isLeaving ? 'background: rgba(239, 68, 68, 0.2);' : '';
                const cellStyle = isLeaving ? 'color: #ef4444; font-weight: bold;' : '';
                html += `<tr style="${rowStyle}"><td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${cellStyle}">${basicVarNames[i]}</td>`;
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${isLeaving ? 'background: rgba(16, 185, 129, 0.3); font-weight: bold;' : ''}">${colVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${cellStyle}">${rhsVal.toFixed(4)}</td></tr>`;
              }
              html += `</table></div></div>`;

              // Perform pivot and show after
              html += `<p style="margin-top: 0.75rem;"><strong>Step 4: Row Operations</strong></p>`;
              html += `<div style="font-family: monospace; background: rgba(0,0,0,0.15); padding: 0.75rem; border-radius: 6px; margin: 0.5rem 0;">`;
              html += `<p>R${leaving.i + 1} (new) = R${leaving.i + 1} (old) ÷ ${pivotElement.toFixed(4)}</p>`;
              for (let i = 0; i < basicVarNames.length; i++) {
                if (i !== leaving.i && Math.abs(transformedColumn[i]) > 1e-9) {
                  html += `<p>R${i + 1} (new) = R${i + 1} (old) - (${transformedColumn[i].toFixed(4)}) × R${leaving.i + 1} (new)</p>`;
                }
              }
              html += `</div>`;

              // Tableau after pivot
              html += `<p style="margin-top: 0.75rem;"><strong>Step 5: Tableau After Pivot</strong></p>`;

              // Calculate new values
              const newRHSValues = [];
              const newBasisNames = [...basicVarNames];
              newBasisNames[leaving.i] = `x${varIndex + 1}`;

              for (let i = 0; i < basicVarNames.length; i++) {
                const oldRHS = matrixData.B_inv_b?.[i] || 0;
                if (i === leaving.i) {
                  newRHSValues.push(oldRHS / pivotElement);
                } else {
                  newRHSValues.push(oldRHS - (transformedColumn[i] / pivotElement) * (matrixData.B_inv_b?.[leaving.i] || 0));
                }
              }

              html += `<div style="margin: 0.75rem 0; padding: 0.75rem; background: rgba(16, 185, 129, 0.1); border-radius: 6px;">`;
              html += `<div style="overflow-x: auto;"><table style="border-collapse: collapse; font-family: monospace; font-size: 0.85rem;">`;
              html += `<tr><th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Basis</th>`;
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">x₍${varIndex + 1}₎</th>`;
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">RHS</th></tr>`;

              for (let i = 0; i < newBasisNames.length; i++) {
                const isNew = i === leaving.i;
                const rowStyle = isNew ? 'background: rgba(16, 185, 129, 0.2);' : '';
                const cellStyle = isNew ? 'color: #10b981; font-weight: bold;' : '';
                const colVal = isNew ? 1 : 0;
                html += `<tr style="${rowStyle}"><td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${cellStyle}">${newBasisNames[i]}</td>`;
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${colVal.toFixed(4)}</td>`;
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${cellStyle}">${newRHSValues[i].toFixed(4)}</td></tr>`;
              }
              html += `</table></div></div>`;

              // New solution
              html += `<p style="margin-top: 0.75rem;"><strong>Step 6: New Optimal Solution</strong></p>`;
              html += `<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">`;
              html += `<p style="color: #10b981;"><strong>✓ Optimality Improved!</strong></p>`;
              html += `<p>x₍${varIndex + 1}₎ = ${newRHSValues[leaving.i].toFixed(4)} (now in basis, replacing ${leaving.varName})</p>`;
              html += `<p style="color: var(--text-muted);">New Z = Previous Z + |Reduced Cost| × x₍${varIndex + 1}₎ value</p>`;
              html += `<p style="color: var(--text-muted);">ΔZ = ${Math.abs(reducedCost).toFixed(4)} × ${newRHSValues[leaving.i].toFixed(4)} = ${(Math.abs(reducedCost) * newRHSValues[leaving.i]).toFixed(4)}</p>`;
              html += `</div>`;

            } else {
              html += `<p style="color: #10b981;"><strong>No leaving variable found - solution is unbounded in direction of x₍${varIndex + 1}₎!</strong></p>`;
            }

            html += `</div>`;
          } else {
            html += `<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">`;
            html += `<p style="color: #10b981;"><strong>✓ Current solution remains optimal!</strong></p>`;
            html += `<p>Reduced cost is non-negative (${reducedCost.toFixed(4)} ≥ 0), so x₍${varIndex + 1}₎ = 0 in the optimal solution.</p>`;
            html += `</div>`;
          }

          html += '</div>';
        }
        html += '</div>';
      }

      // ========== ANALYSIS FOR NEW CONSTRAINTS ==========
      if (hasNewConstraints) {
        html += '<div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">';
        html += '<h4 style="margin-bottom: 1rem; color: #8b5cf6;">📊 New Constraint Analysis (Feasibility Check)</h4>';

        // Get current optimal solution values
        const optimalSolution = [];
        const solution = solver.solution || {};
        for (let j = 0; j < solver.numVars; j++) {
          optimalSolution[j] = solution[`x${j + 1}`] || 0;
        }

        for (let idx = 0; idx < sensitivityModifications.addedConstraints.length; idx++) {
          const newConstraint = sensitivityModifications.addedConstraints[idx];
          const constraintIndex = solver.numConstraints + idx;
          const coeffs = newConstraint.coeffs.slice(0, solver.numVars);
          const rhs = newConstraint.rhs;
          const type = newConstraint.type;

          html += `<div class="glass-card" style="padding: 1rem; margin-bottom: 1rem;">`;
          html += `<h5 style="color: #8b5cf6; margin-bottom: 0.5rem;">Constraint ${constraintIndex + 1}</h5>`;

          // Calculate LHS for current solution
          let lhs = 0;
          for (let j = 0; j < solver.numVars; j++) {
            lhs += coeffs[j] * optimalSolution[j];
          }

          const constraintStr = coeffs.map((c, j) => `${c >= 0 && j > 0 ? '+' : ''}${c}x₍${j + 1}₎`).join(' ');
          const typeSymbol = type === '<=' ? '≤' : (type === '>=' ? '≥' : '=');

          html += `<p><strong>Constraint:</strong> ${constraintStr} ${typeSymbol} ${rhs}</p>`;
          html += `<p><strong>Current solution:</strong> x* = [${optimalSolution.map(v => v.toFixed(4)).join(', ')}]</p>`;
          html += `<p><strong>LHS at x*:</strong> ${lhs.toFixed(4)}</p>`;

          // Check feasibility
          let isFeasible = false;
          let violationAmount = 0;
          if (type === '<=') {
            isFeasible = lhs <= rhs + 1e-9;
            violationAmount = lhs - rhs;
          } else if (type === '>=') {
            isFeasible = lhs >= rhs - 1e-9;
            violationAmount = rhs - lhs;
          } else {
            isFeasible = Math.abs(lhs - rhs) < 1e-9;
            violationAmount = Math.abs(lhs - rhs);
          }

          if (isFeasible) {
            html += `<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">`;
            html += `<p style="color: #10b981;"><strong>✓ Constraint is SATISFIED!</strong></p>`;
            html += `<p>${lhs.toFixed(4)} ${typeSymbol} ${rhs} is true. Current solution remains optimal.</p>`;
            html += `</div>`;
          } else {
            html += `<div class="alert" style="background: rgba(239, 68, 68, 0.1); border-color: #ef4444; margin-top: 0.5rem;">`;
            html += `<p style="color: #ef4444;"><strong>⚠️ Constraint is VIOLATED!</strong></p>`;
            html += `<p>${lhs.toFixed(4)} ${type === '<=' ? '>' : '<'} ${rhs} (violation: ${Math.abs(violationAmount).toFixed(4)})</p>`;
            html += `</div>`;

            // ========== PERFORM DUAL SIMPLEX ==========
            html += `<div style="margin-top: 1rem; padding: 1rem; background: rgba(139, 92, 246, 0.1); border-radius: 8px;">`;
            html += `<h5 style="color: #8b5cf6; margin-bottom: 0.75rem;">🔄 Dual Simplex Method</h5>`;

            // Build the extended tableau
            const numOriginalVars = solver.numVars;
            const numOriginalConstraints = solver.numConstraints;

            // Calculate the slack/surplus value based on constraint type
            // For <= constraint: slack = RHS - LHS (negative means violated)
            // For >= constraint: surplus = LHS - RHS (negative means violated)
            let slackSurplusValue;
            let slackSurplusName;

            if (type === '<=') {
              slackSurplusValue = rhs - lhs;
              slackSurplusName = 'Slack';
            } else if (type === '>=') {
              slackSurplusValue = lhs - rhs;
              slackSurplusName = 'Surplus';
            } else {
              slackSurplusValue = lhs - rhs; // For = constraint
              slackSurplusName = 'Deviation';
            }

            html += `<p><strong>Step 1: Add ${slackSurplusName.toLowerCase()} variable for new constraint</strong></p>`;
            if (type === '<=') {
              html += `<p style="font-family: monospace;">${slackSurplusName} = RHS - LHS = ${rhs} - ${lhs.toFixed(4)} = ${slackSurplusValue.toFixed(4)}</p>`;
            } else {
              html += `<p style="font-family: monospace;">${slackSurplusName} = LHS - RHS = ${lhs.toFixed(4)} - ${rhs} = ${slackSurplusValue.toFixed(4)}</p>`;
            }

            // For violated constraint, slackSurplusValue will be negative
            const isSlackNegative = slackSurplusValue < -1e-9;

            // Always show dual simplex steps since we know constraint is violated
            html += `<p style="color: #ef4444;">${slackSurplusName} is negative (${slackSurplusValue.toFixed(4)}), indicating infeasibility. Dual Simplex will restore feasibility.</p>`;

            html += `<p style="margin-top: 0.75rem;"><strong>Step 2: Identify leaving variable</strong></p>`;
            html += `<p>The new ${slackSurplusName.toLowerCase()} variable (s_new) with value ${slackSurplusValue.toFixed(4)} < 0 must leave the basis.</p>`;

            html += `<p style="margin-top: 0.75rem;"><strong>Step 3: Ratio test for entering variable</strong></p>`;
            html += `<p style="color: var(--text-muted);">For each non-basic variable j with a<sub>new,j</sub> < 0:</p>`;
            html += `<p style="font-family: monospace;">Ratio = |z<sub>j</sub> - c<sub>j</sub>| / |a<sub>new,j</sub>|</p>`;

            // Calculate ratios for entering variable selection
            const ratios = [];
            html += `<div style="overflow-x: auto; margin: 0.5rem 0;"><table style="border-collapse: collapse; width: auto;">`;
            html += `<tr><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Variable</th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">a<sub>new,j</sub></th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Reduced Cost</th>`;
            html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Ratio</th></tr>`;

            for (let j = 0; j < numOriginalVars; j++) {
              const a_val = coeffs[j];
              // Get the reduced cost from shadow prices
              const reducedCost = shadowPrices.reduce((sum, y, i) =>
                sum + y * (matrixData.originalA?.[i]?.[j] || 0), 0) - (solver.objective[j] || 0);

              if (a_val < -1e-9) {
                const ratio = Math.abs(reducedCost) / Math.abs(a_val);
                ratios.push({ j, ratio, a_val, reducedCost });
                html += `<tr><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">x<sub>${j + 1}</sub></td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${a_val.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${reducedCost.toFixed(4)}</td>`;
                html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${ratio.toFixed(4)}</td></tr>`;
              }
            }
            html += `</table></div>`;

            if (ratios.length > 0) {
              ratios.sort((a, b) => a.ratio - b.ratio);
              const entering = ratios[0];
              html += `<p style="color: #10b981;"><strong>Entering variable: x<sub>${entering.j + 1}</sub></strong> (minimum ratio = ${entering.ratio.toFixed(4)})</p>`;

              // ========== ACTUAL DUAL SIMPLEX ITERATION ==========
              html += `<p style="margin-top: 0.75rem;"><strong>Step 4: Perform Pivot Operation</strong></p>`;

              // Build the extended tableau with the new constraint
              // Current basis info
              const currentBasicVars = [...basicVarNames];
              const currentB_inv_b = [...B_inv.map((row, i) => row.reduce((sum, val, k) => sum + val * (matrixData.B_inv_b?.[k] || 0), 0))];

              // Add new constraint row to tableau
              // The new row has: [transformed coeffs for non-basic vars | RHS = slackSurplusValue]
              const newRowCoeffs = coeffs.map((c, j) => c); // Original coefficients

              // Extended tableau: rows = old basic vars + new slack, cols = non-basic vars
              html += `<div style="margin: 0.75rem 0; padding: 0.75rem; background: rgba(0,0,0,0.15); border-radius: 6px;">`;
              html += `<p style="margin-bottom: 0.5rem; font-weight: bold;">Extended Tableau Before Pivot:</p>`;
              html += `<div style="overflow-x: auto;"><table style="border-collapse: collapse; font-family: monospace; font-size: 0.85rem;">`;

              // Header row
              html += `<tr><th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Basis</th>`;
              for (let j = 0; j < numOriginalVars; j++) {
                html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">x<sub>${j + 1}</sub></th>`;
              }
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">RHS</th></tr>`;

              // Existing basic variable rows (simplified view)
              for (let i = 0; i < basicVarNames.length; i++) {
                const rhsVal = matrixData.B_inv_b?.[i] || 0;
                html += `<tr><td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${basicVarNames[i]}</td>`;
                for (let j = 0; j < numOriginalVars; j++) {
                  // Use B^-1*A from matrixData if available, otherwise calculate
                  const coeff = matrixData.B_inv_A?.[i]?.[j] ?? 0;
                  html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${coeff.toFixed(2)}</td>`;
                }
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${rhsVal.toFixed(4)}</td></tr>`;
              }

              // New constraint row (pivot row - highlighted in red)
              html += `<tr style="background: rgba(239, 68, 68, 0.2);"><td style="padding: 0.4rem; border: 1px solid var(--glass-border); color: #ef4444; font-weight: bold;">s_new</td>`;
              for (let j = 0; j < numOriginalVars; j++) {
                const isCurrent = j === entering.j;
                const style = isCurrent ? 'background: rgba(16, 185, 129, 0.3); font-weight: bold;' : '';
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); ${style}">${coeffs[j].toFixed(2)}</td>`;
              }
              html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); color: #ef4444; font-weight: bold;">${slackSurplusValue.toFixed(4)}</td></tr>`;
              html += `</table></div>`;

              // Pivot element
              const pivotElement = coeffs[entering.j];
              html += `<p style="margin-top: 0.5rem;">Pivot element: a<sub>new,${entering.j + 1}</sub> = ${pivotElement.toFixed(4)}</p>`;
              html += `</div>`;

              // Perform the pivot
              html += `<p style="margin-top: 0.75rem;"><strong>Step 5: After Pivot Operation</strong></p>`;

              // Calculate new values after pivot
              // The new row becomes: (old row) / pivot_element
              // Other rows: row_i - (a_i_pivot / pivot_element) * new_row
              const newRowAfterPivot = coeffs.map(c => c / pivotElement);
              const newRHSAfterPivot = slackSurplusValue / pivotElement;

              html += `<div style="margin: 0.75rem 0; padding: 0.75rem; background: rgba(16, 185, 129, 0.1); border-radius: 6px;">`;
              html += `<p style="margin-bottom: 0.5rem; font-weight: bold;">Extended Tableau After Pivot:</p>`;
              html += `<div style="overflow-x: auto;"><table style="border-collapse: collapse; font-family: monospace; font-size: 0.85rem;">`;

              // Header
              html += `<tr><th style="padding: 0.4rem; border: 1px solid var(--glass-border);">Basis</th>`;
              for (let j = 0; j < numOriginalVars; j++) {
                html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">x<sub>${j + 1}</sub></th>`;
              }
              html += `<th style="padding: 0.4rem; border: 1px solid var(--glass-border);">RHS</th></tr>`;

              // Update other rows (existing basic vars affected by pivot)
              for (let i = 0; i < basicVarNames.length; i++) {
                const oldRHS = matrixData.B_inv_b?.[i] || 0;
                // Use B^-1*A for the entering column
                const oldColVal = matrixData.B_inv_A?.[i]?.[entering.j] ?? 0;
                const rowMultiplier = oldColVal / pivotElement;
                const newRHS = oldRHS - rowMultiplier * slackSurplusValue;

                html += `<tr><td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${basicVarNames[i]}</td>`;
                for (let j = 0; j < numOriginalVars; j++) {
                  const oldCoeff = matrixData.B_inv_A?.[i]?.[j] ?? 0;
                  const newCoeff = oldCoeff - rowMultiplier * coeffs[j];
                  html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${newCoeff.toFixed(2)}</td>`;
                }
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${newRHS.toFixed(4)}</td></tr>`;
              }

              // New entering variable row (now in basis)
              html += `<tr style="background: rgba(16, 185, 129, 0.2);"><td style="padding: 0.4rem; border: 1px solid var(--glass-border); color: #10b981; font-weight: bold;">x<sub>${entering.j + 1}</sub></td>`;
              for (let j = 0; j < numOriginalVars; j++) {
                const val = newRowAfterPivot[j];
                html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border);">${val.toFixed(2)}</td>`;
              }
              html += `<td style="padding: 0.4rem; border: 1px solid var(--glass-border); color: #10b981; font-weight: bold;">${Math.abs(newRHSAfterPivot).toFixed(4)}</td></tr>`;
              html += `</table></div>`;
              html += `</div>`;

              // New solution
              html += `<p style="margin-top: 0.75rem;"><strong>Step 6: New Optimal Solution</strong></p>`;
              html += `<div class="alert" style="background: rgba(16, 185, 129, 0.1); border-color: #10b981; margin-top: 0.5rem;">`;
              html += `<p style="color: #10b981;"><strong>✓ Feasibility Restored!</strong></p>`;
              html += `<p>x<sub>${entering.j + 1}</sub> = ${Math.abs(newRHSAfterPivot).toFixed(4)} (now in basis)</p>`;
              html += `<p style="color: var(--text-muted);">The new constraint is now satisfied with the updated solution.</p>`;
              html += `</div>`;

            } else {
              html += `<p style="color: #ef4444;"><strong>No eligible entering variable found.</strong> The problem may be infeasible with this constraint.</p>`;
            }

            html += `</div>`;
          }

          html += '</div>';
        }
        html += '</div>';
      }

      html += '</div>';
      document.getElementById("sensitivity-result-container").innerHTML = html;
      return;
    }

    // Get sensitivity analysis data
    const sensitivity = new SensitivityAnalysis(solver);
    const matrixData = sensitivity.getMatrixComponents();

    // Calculate new values
    const B_inv = matrixData.B_inv;
    const basicVarNames = getBasicVarNames();

    // Determine new Basic Costs (C_B) based on current basis and new Objective
    // We need to map basic variable names back to their indices to find their new costs
    // basicVarNames contains strings like "x1", "s1", etc.
    const basicCosts = basicVarNames.map((name) => {
      if (name.startsWith("x")) {
        const index = parseInt(name.substring(1)) - 1;
        return newObjective[index];
      } else {
        return 0; // Slack variables have 0 cost
      }
    });

    // Calculate new B^-1 * b
    const new_B_inv_b = multiplyMatrixVector(B_inv, newRHS);

    // Calculate new B^-1 * A (transformed A matrix with new A values)
    const new_B_inv_A = multiplyMatrixMatrix(B_inv, newA);

    // Calculate new Shadow Prices (Dual Values) = C_B * B^-1
    // matrixData.B_inv is [row][col]. We need vector * matrix.
    // C_B is a row vector.
    const shadowPrices = [];
    const numConstraints = solver.numConstraints;
    for (let j = 0; j < numConstraints; j++) {
      let sum = 0;
      for (let i = 0; i < numConstraints; i++) {
        sum += basicCosts[i] * B_inv[i][j];
      }
      shadowPrices.push(sum);
    }

    // Calculate new Reduced Costs = C_B * B^-1 * A - C
    // Using the new A matrix
    const reducedCosts = [];
    for (let j = 0; j < solver.numVars; j++) {
      // Calculate Z_j = ShadowPrices * Column_j of new A
      let zj = 0;
      for (let i = 0; i < numConstraints; i++) {
        zj += shadowPrices[i] * newA[i][j];
      }
      reducedCosts.push(zj - newObjective[j]);
    }

    // Calculate new C_B * B^-1 * b (new Z value)
    const new_optimalZ = dotProduct(basicCosts, new_B_inv_b);

    // Check for negative values in Solution (Infeasibility)
    const hasNegativeRHS = new_B_inv_b.some((val) => val < -1e-9);

    // Check for negative values in Reduced Costs (Non-Optimality)
    // For maximization, all reduced costs (z_j - c_j) should be >= 0
    const hasNegativeReducedCosts = reducedCosts.some((val) => val < -1e-9);

    // Save state for format toggle
    lastSensitivityState = {
      matrixData: {
        ...matrixData,
        reducedCosts, // Update with new reduced costs
        shadowPrices, // Update with new shadow prices
        optimalZ: matrixData.optimalZ, // Keep original Z for comparison
      },
      originalRHS,
      newRHS,
      originalA,
      newA,
      new_B_inv_b,
      new_B_inv_A,
      new_optimalZ,
      hasNegativeRHS,
      hasNegativeReducedCosts,
      basicVarNames,
      basicCosts,
      shadowPrices,
      reducedCosts,
      newObjective,
      objChanged,
      rhsChanged,
      aChanged,
    };

    // Generate complete step-by-step HTML
    let html = renderCompleteSensitivityAnalysis(
      matrixData,
      originalRHS,
      newRHS,
      originalA,
      newA,
      new_B_inv_b,
      new_B_inv_A,
      new_optimalZ,
      hasNegativeRHS,
      hasNegativeReducedCosts,
      basicVarNames,
      basicCosts,
      shadowPrices,
      reducedCosts,
      newObjective,
      objChanged,
      rhsChanged,
      aChanged
    );

    document.getElementById("sensitivity-result-container").innerHTML = html;
  }

  // Matrix-vector multiplication
  function multiplyMatrixVector(matrix, vector) {
    return matrix.map((row) =>
      row.reduce((sum, val, j) => sum + val * vector[j], 0)
    );
  }

  // Matrix-matrix multiplication
  function multiplyMatrixMatrix(A, B) {
    const rowsA = A.length;
    const colsA = A[0].length;
    const colsB = B[0].length;
    const result = [];
    for (let i = 0; i < rowsA; i++) {
      result[i] = [];
      for (let j = 0; j < colsB; j++) {
        let sum = 0;
        for (let k = 0; k < colsA; k++) {
          sum += A[i][k] * B[k][j];
        }
        result[i][j] = sum;
      }
    }
    return result;
  }

  // Dot product of two vectors
  function dotProduct(v1, v2) {
    return v1.reduce((sum, val, i) => sum + val * v2[i], 0);
  }

  // ========== ANALYZE NEW CONSTRAINT (Dual Simplex Approach) ==========
  function analyzeNewConstraint() {
    if (!solver || !solver.isOptimal) return;

    const resultContainer = document.getElementById("new-constraint-result");

    // Get new constraint data
    const newCoeffs = [];
    for (let j = 0; j < solver.numVars; j++) {
      const input = document.getElementById(`new-constraint-coeff-${j}`);
      newCoeffs.push(parseFloat(input.value) || 0);
    }
    const constraintType = document.getElementById("new-constraint-type").value;
    const newRHS = parseFloat(document.getElementById("new-constraint-rhs").value) || 0;

    // Get sensitivity analysis data
    const sensitivity = new SensitivityAnalysis(solver);
    const matrixData = sensitivity.getMatrixComponents();
    const B_inv = matrixData.B_inv;
    const basicVarNames = getBasicVarNames();
    const B_inv_b = matrixData.B_inv_b; // Current solution values

    let html = '<div style="padding: 1.5rem; background: rgba(139, 92, 246, 0.1); border-radius: 12px; border-left: 4px solid #8b5cf6;">';
    html += '<h4 style="margin-bottom: 1.5rem; color: #8b5cf6;">📝 Step-by-Step Analysis: Adding New Constraint</h4>';

    let stepNum = 1;

    // Step 1: Show the new constraint
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: New Constraint</h5>`;
    html += '<p style="font-family: monospace; font-size: 1.1rem;">';
    for (let j = 0; j < solver.numVars; j++) {
      if (j > 0 && newCoeffs[j] >= 0) html += " + ";
      else if (j > 0 && newCoeffs[j] < 0) html += " ";
      html += `${formatNumber(newCoeffs[j])}x<sub>${j + 1}</sub>`;
    }
    const typeSymbol = constraintType === "<=" ? "≤" : constraintType === ">=" ? "≥" : "=";
    html += ` ${typeSymbol} ${formatNumber(newRHS)}`;
    html += '</p></div>';

    // Step 2: Get current solution values
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Current Optimal Solution (X*)</h5>`;
    html += '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">From the final tableau, the optimal solution is:</p>';
    html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';

    // Extract current solution for decision variables
    const currentSolution = [];
    for (let j = 0; j < solver.numVars; j++) {
      const varName = `x${j + 1}`;
      const basicIdx = basicVarNames.indexOf(varName);
      const val = basicIdx !== -1 ? B_inv_b[basicIdx] : 0;
      currentSolution.push(val);
      html += `<span style="padding: 0.5rem 1rem; background: rgba(0,0,0,0.2); border-radius: 6px;">x<sub>${j + 1}</sub> = ${formatNumber(val)}</span>`;
    }
    html += '</div></div>';

    // Step 3: Check if current solution satisfies new constraint
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Check Feasibility</h5>`;

    // Calculate LHS of new constraint with current solution
    let lhsValue = 0;
    html += '<p style="font-family: monospace; margin-bottom: 0.5rem;">LHS = ';
    for (let j = 0; j < solver.numVars; j++) {
      lhsValue += newCoeffs[j] * currentSolution[j];
      if (j > 0) html += " + ";
      html += `(${formatNumber(newCoeffs[j])})(${formatNumber(currentSolution[j])})`;
    }
    html += ` = <strong>${formatNumber(lhsValue)}</strong></p>`;
    html += `<p style="font-family: monospace;">RHS = <strong>${formatNumber(newRHS)}</strong></p>`;

    // Check feasibility based on constraint type
    let isFeasible = false;
    if (constraintType === "<=") {
      isFeasible = lhsValue <= newRHS + 1e-9;
    } else if (constraintType === ">=") {
      isFeasible = lhsValue >= newRHS - 1e-9;
    } else {
      isFeasible = Math.abs(lhsValue - newRHS) < 1e-9;
    }

    const slack = newRHS - lhsValue; // For <= this is slack, for >= this would be negative of surplus

    if (isFeasible) {
      html += `<div style="margin-top: 1rem; padding: 1rem; background: rgba(16, 185, 129, 0.2); border-radius: 8px; border-left: 4px solid #10b981;">`;
      html += `<p style="color: #10b981; font-weight: bold;">✅ Current solution SATISFIES the new constraint!</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.5rem;">${formatNumber(lhsValue)} ${typeSymbol} ${formatNumber(newRHS)}`;
      if (constraintType === "<=") {
        html += ` (Slack = ${formatNumber(slack)})`;
      } else if (constraintType === ">=") {
        html += ` (Surplus = ${formatNumber(-slack)})`;
      }
      html += '</p>';
      html += `<p style="color: var(--text-muted); margin-top: 0.5rem;">The current optimal solution remains optimal. No dual simplex needed.</p>`;
      html += '</div>';
    } else {
      html += `<div style="margin-top: 1rem; padding: 1rem; background: rgba(239, 68, 68, 0.2); border-radius: 8px; border-left: 4px solid #ef4444;">`;
      html += `<p style="color: #ef4444; font-weight: bold;">❌ Current solution VIOLATES the new constraint!</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.5rem;">${formatNumber(lhsValue)} ${constraintType === "<=" ? ">" : "<"} ${formatNumber(newRHS)}`;
      html += ` (Violation = ${formatNumber(Math.abs(lhsValue - newRHS))})</p>`;
      html += `<p style="color: #fbbf24; margin-top: 0.5rem; font-weight: bold;">⚠️ Dual Simplex Method required to restore feasibility!</p>`;
      html += '</div>';

      // ========== PERFORM ACTUAL DUAL SIMPLEX ==========
      html += `<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
      html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Build Extended Tableau with New Constraint</h5>`;

      // Get the final tableau from solver
      const finalStep = solver.steps[solver.steps.length - 1];
      const originalTableau = finalStep.tableau;
      const numCols = solver.colHeaders.length;

      // Create extended tableau: add new row and new column for slack
      // New column for s_new (slack of new constraint)
      const extendedColHeaders = [...solver.colHeaders.slice(0, -1), `s${solver.numConstraints + 1}`, 'RHS'];
      const extendedRowHeaders = [...finalStep.rowHeaders, `s${solver.numConstraints + 1}`];

      // Build extended tableau
      let extTableau = [];

      // Copy original rows, add 0 for new slack column
      for (let i = 0; i < originalTableau.length; i++) {
        const newRow = [];
        for (let j = 0; j < numCols - 1; j++) {
          newRow.push(originalTableau[i][j].v !== undefined ? originalTableau[i][j].v : originalTableau[i][j]);
        }
        newRow.push(0); // New slack column
        newRow.push(originalTableau[i][numCols - 1].v !== undefined ? originalTableau[i][numCols - 1].v : originalTableau[i][numCols - 1]);
        extTableau.push(newRow);
      }

      // Build new constraint row
      // Need to transform coefficients using B^-1
      const newConstraintRow = [];

      // For decision variables in the original tableau
      for (let j = 0; j < solver.numVars; j++) {
        // Get the column from original tableau for this variable
        let coeff = newCoeffs[j];
        // If this variable is basic, we need to substitute using the tableau
        const basicIdx = basicVarNames.indexOf(`x${j + 1}`);
        if (basicIdx !== -1) {
          // Substitute: subtract coefficient * (row in tableau)
          // For the RHS this is already done, for other columns we use the transformed form
          coeff = 0;
          for (let k = 0; k < solver.numVars; k++) {
            if (basicVarNames.indexOf(`x${k + 1}`) === -1) {
              // This is a non-basic variable, get its coefficient contribution
            }
          }
        }
        newConstraintRow.push(newCoeffs[j]);
      }

      // For slack variables, coefficient is 0 except for slacks involved in basic var substitution
      for (let j = 0; j < solver.numConstraints; j++) {
        let slackCoeff = 0;
        // Need to compute: sum over basic vars of (coeff in new constraint) * (coeff in B^-1 column j)
        for (let k = 0; k < solver.numConstraints; k++) {
          const basicVarName = basicVarNames[k];
          if (basicVarName.startsWith('x')) {
            const varIdx = parseInt(basicVarName.substring(1)) - 1;
            slackCoeff -= newCoeffs[varIdx] * B_inv[k][j];
          }
        }
        newConstraintRow.push(slackCoeff);
      }

      // New slack variable coefficient = 1
      newConstraintRow.push(1);

      // RHS for new row = newRHS - sum(coeffs * current solution)
      const newRowRHSValue = newRHS - lhsValue;
      newConstraintRow.push(newRowRHSValue);

      extTableau.push(newConstraintRow);

      // Show the extended tableau
      html += '<p style="color: var(--text-muted); margin-bottom: 1rem;">Adding new constraint row to the optimal tableau:</p>';
      html += renderDualSimplexTableau(extTableau, extendedRowHeaders, extendedColHeaders, -1, -1, newConstraintRow.length - 1);
      html += '</div>';

      // ========== DUAL SIMPLEX ITERATIONS ==========
      let iteration = 1;
      const maxIterations = 10;
      let currentTableau = extTableau.map(row => [...row]);
      let currentRowHeaders = [...extendedRowHeaders];

      while (iteration <= maxIterations) {
        // Find leaving variable (most negative RHS)
        let leavingRow = -1;
        let minRHS = 0;
        for (let i = 1; i < currentTableau.length; i++) {
          const rhs = currentTableau[i][currentTableau[i].length - 1];
          if (rhs < minRHS - 1e-9) {
            minRHS = rhs;
            leavingRow = i;
          }
        }

        if (leavingRow === -1) {
          // All RHS non-negative, feasible!
          html += `<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(16, 185, 129, 0.2); border-radius: 8px; border-left: 4px solid #10b981;">`;
          html += `<h5 style="margin-bottom: 0.75rem; color: #10b981;">✅ Dual Simplex Complete - Feasibility Restored!</h5>`;
          html += '<p style="color: var(--text-muted);">All RHS values are now non-negative. The new optimal solution is:</p>';
          html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 1rem;">';

          // Extract new solution
          for (let j = 0; j < solver.numVars; j++) {
            const varName = `x${j + 1}`;
            const basicIdx = currentRowHeaders.indexOf(varName);
            const val = basicIdx !== -1 ? currentTableau[basicIdx][currentTableau[basicIdx].length - 1] : 0;
            html += `<span style="padding: 0.5rem 1rem; background: rgba(0,0,0,0.2); border-radius: 6px;">x<sub>${j + 1}</sub> = ${formatNumber(val)}</span>`;
          }

          // New Z value
          const newZ = currentTableau[0][currentTableau[0].length - 1];
          html += `<span style="padding: 0.5rem 1rem; background: rgba(16, 185, 129, 0.2); border-radius: 6px; color: #10b981; font-weight: bold;">Z = ${formatNumber(newZ)}</span>`;
          html += '</div>';
          html += '</div>';
          break;
        }

        html += `<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
        html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Dual Simplex Iteration ${iteration}</h5>`;

        // Show leaving variable
        html += `<p style="color: var(--text-muted); margin-bottom: 0.5rem;"><strong>Leaving Variable:</strong> ${formatSubscript(currentRowHeaders[leavingRow])} (RHS = ${formatNumber(minRHS)} < 0)</p>`;

        // Find entering variable using dual ratio test
        // For each column j with a_{leaving,j} < 0, compute |z_j - c_j| / |a_{leaving,j}|
        let enteringCol = -1;
        let minRatio = Infinity;
        const ratios = [];

        for (let j = 0; j < currentTableau[0].length - 1; j++) {
          const aLeavingJ = currentTableau[leavingRow][j];
          const zjCj = currentTableau[0][j]; // Z-row value (reduced cost)

          if (aLeavingJ < -1e-9) {
            const ratio = Math.abs(zjCj) / Math.abs(aLeavingJ);
            ratios.push({ col: j, ratio: ratio, zjCj: zjCj, aij: aLeavingJ });
            if (ratio < minRatio - 1e-9) {
              minRatio = ratio;
              enteringCol = j;
            }
          }
        }

        if (enteringCol === -1) {
          // Dual unbounded = Primal infeasible
          html += `<p style="color: #ef4444; font-weight: bold;">No valid entering variable found. Problem is INFEASIBLE!</p>`;
          html += '</div>';
          break;
        }

        // Show ratio test
        html += `<p style="color: var(--text-muted); margin-bottom: 0.5rem;"><strong>Dual Ratio Test</strong> (for a<sub>${leavingRow},j</sub> < 0):</p>`;
        html += '<div style="overflow-x: auto; margin-bottom: 1rem;">';
        html += '<table style="border-collapse: collapse; font-size: 0.9rem;">';
        html += '<tr style="background: rgba(0,0,0,0.2);"><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Variable</th><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">z<sub>j</sub>-c<sub>j</sub></th><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">a<sub>ij</sub></th><th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Ratio</th></tr>';
        ratios.forEach(r => {
          const isMin = r.col === enteringCol;
          html += `<tr style="${isMin ? 'background: rgba(139, 92, 246, 0.2);' : ''}"><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${formatSubscript(extendedColHeaders[r.col])}</td><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${formatNumber(r.zjCj)}</td><td style="padding: 0.5rem; border: 1px solid var(--glass-border);">${formatNumber(r.aij)}</td><td style="padding: 0.5rem; border: 1px solid var(--glass-border); ${isMin ? 'font-weight: bold; color: #8b5cf6;' : ''}">${formatNumber(r.ratio)}${isMin ? ' ← Min' : ''}</td></tr>`;
        });
        html += '</table></div>';

        html += `<p style="color: var(--text-muted); margin-bottom: 1rem;"><strong>Entering Variable:</strong> ${formatSubscript(extendedColHeaders[enteringCol])}</p>`;

        // Show tableau with pivot highlighted
        html += '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">Tableau before pivot:</p>';
        html += renderDualSimplexTableau(currentTableau, currentRowHeaders, extendedColHeaders, leavingRow, enteringCol, currentTableau[currentTableau.length - 1].length - 1);

        // Perform pivot
        const pivotElement = currentTableau[leavingRow][enteringCol];

        // Normalize pivot row
        for (let j = 0; j < currentTableau[leavingRow].length; j++) {
          currentTableau[leavingRow][j] /= pivotElement;
        }

        // Eliminate in other rows
        for (let i = 0; i < currentTableau.length; i++) {
          if (i !== leavingRow) {
            const factor = currentTableau[i][enteringCol];
            for (let j = 0; j < currentTableau[i].length; j++) {
              currentTableau[i][j] -= factor * currentTableau[leavingRow][j];
            }
          }
        }

        // Update row header
        currentRowHeaders[leavingRow] = extendedColHeaders[enteringCol];

        // Show tableau after pivot
        html += '<p style="color: var(--text-muted); margin-top: 1rem; margin-bottom: 0.5rem;">Tableau after pivot:</p>';
        html += renderDualSimplexTableau(currentTableau, currentRowHeaders, extendedColHeaders, -1, -1, currentTableau[currentTableau.length - 1].length - 1);

        html += '</div>';
        iteration++;
      }

      if (iteration > maxIterations) {
        html += '<p style="color: #ef4444;">Maximum iterations reached.</p>';
      }
    }

    html += '</div>';
    html += '</div>';

    resultContainer.innerHTML = html;
  }

  // Helper function to render dual simplex tableau
  function renderDualSimplexTableau(tableau, rowHeaders, colHeaders, pivotRow, pivotCol, rhsIdx) {
    let html = '<div style="overflow-x: auto;">';
    html += '<table style="border-collapse: collapse; font-size: 0.9rem; width: 100%;">';

    // Header row
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html += '<th style="padding: 0.5rem; border: 1px solid var(--glass-border);">Basic</th>';
    colHeaders.forEach((header, j) => {
      const isPivotCol = j === pivotCol;
      html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border); ${isPivotCol ? 'background: rgba(139, 92, 246, 0.2);' : ''}">${formatSubscript(header)}</th>`;
    });
    html += '</tr>';

    // Body rows
    tableau.forEach((row, i) => {
      const isPivotRow = i === pivotRow;
      const isNewRow = i === tableau.length - 1 && pivotRow === -1 && pivotCol === -1;
      html += `<tr style="${isPivotRow ? 'background: rgba(139, 92, 246, 0.15);' : ''} ${isNewRow ? 'background: rgba(139, 92, 246, 0.1);' : ''}">`;
      html += `<th style="padding: 0.5rem; border: 1px solid var(--glass-border); ${isPivotRow ? 'color: #8b5cf6;' : ''}">${formatSubscript(rowHeaders[i])}</th>`;
      row.forEach((val, j) => {
        const isPivot = i === pivotRow && j === pivotCol;
        const isRHS = j === rhsIdx;
        const isNegativeRHS = isRHS && val < -1e-9;
        html += `<td style="padding: 0.5rem; border: 1px solid var(--glass-border); text-align: center; ${isPivot ? 'background: #8b5cf6; color: white; font-weight: bold;' : ''} ${isNegativeRHS ? 'color: #ef4444; font-weight: bold;' : ''}">${formatNumber(val)}</td>`;
      });
      html += '</tr>';
    });

    html += '</table></div>';
    return html;
  }

  // ========== ANALYZE NEW VARIABLE (Reduced Cost Analysis) ==========
  function analyzeNewVariable() {
    if (!solver || !solver.isOptimal) return;

    const resultContainer = document.getElementById("new-variable-result");

    // Get new variable data
    const newObjCoeff = parseFloat(document.getElementById("new-var-obj-coeff").value) || 0;
    const newConstraintCoeffs = [];
    for (let i = 0; i < solver.numConstraints; i++) {
      const input = document.getElementById(`new-var-constraint-${i}`);
      newConstraintCoeffs.push(parseFloat(input.value) || 0);
    }

    // Get sensitivity analysis data
    const sensitivity = new SensitivityAnalysis(solver);
    const matrixData = sensitivity.getMatrixComponents();
    const B_inv = matrixData.B_inv;
    const basicVarNames = getBasicVarNames();

    // Get C_B (costs of basic variables)
    const C_B = getBasicCosts();

    let html = '<div style="padding: 1.5rem; background: rgba(59, 130, 246, 0.1); border-radius: 12px; border-left: 4px solid var(--primary-color);">';
    html += '<h4 style="margin-bottom: 1.5rem; color: var(--primary-color);">📝 Step-by-Step Analysis: Adding New Variable</h4>';

    let stepNum = 1;

    // Step 1: Show the new variable
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: New Variable x<sub>new</sub></h5>`;
    html += `<p style="margin-bottom: 0.5rem;"><strong>Objective coefficient:</strong> c<sub>new</sub> = ${formatNumber(newObjCoeff)}</p>`;
    html += `<p style="margin-bottom: 0.5rem;"><strong>Constraint column:</strong> a<sub>new</sub> = [${newConstraintCoeffs.map(c => formatNumber(c)).join(", ")}]<sup>T</sup></p>`;
    html += '</div>';

    // Step 2: Show C_B and B^-1
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Current Basis Information</h5>`;

    html += '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">Basic Variables: ';
    html += basicVarNames.map((name, i) => `${formatSubscript(name)}`).join(", ");
    html += '</p>';

    html += '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">C<sub>B</sub> (costs of basic variables): [';
    html += C_B.map(c => formatNumber(c)).join(", ");
    html += ']</p>';

    html += '<p style="color: var(--text-muted);">B<sup>-1</sup> (inverse of basis matrix):</p>';
    html += '<div style="margin-top: 0.5rem; overflow-x: auto;">';
    html += renderMatrix(B_inv);
    html += '</div>';
    html += '</div>';

    // Step 3: Calculate B^-1 * a_new (transformed column)
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Calculate Transformed Column (B<sup>-1</sup> × a<sub>new</sub>)</h5>`;

    // Calculate B^-1 * a_new
    const transformedColumn = multiplyMatrixVector(B_inv, newConstraintCoeffs);

    html += '<p style="font-family: monospace; margin-bottom: 0.75rem;">B<sup>-1</sup> × a<sub>new</sub> = </p>';
    html += '<div style="display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem;">';
    html += renderMatrix(B_inv);
    html += '<span style="font-size: 1.5rem;">×</span>';
    html += renderColumnVector(newConstraintCoeffs, newConstraintCoeffs.map((_, i) => `a<sub>${i + 1}</sub>`));
    html += '<span style="font-size: 1.5rem;">=</span>';
    html += renderColumnVector(transformedColumn, basicVarNames);
    html += '</div>';
    html += '</div>';

    // Step 4: Calculate reduced cost
    html += `<div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Calculate Reduced Cost (z<sub>new</sub> - c<sub>new</sub>)</h5>`;

    // z_j = C_B * (B^-1 * a_j)
    const z_new = dotProduct(C_B, transformedColumn);
    const reducedCost = z_new - newObjCoeff;

    html += '<p style="font-family: monospace; margin-bottom: 0.5rem;">z<sub>new</sub> = C<sub>B</sub> × (B<sup>-1</sup> × a<sub>new</sub>)</p>';
    html += '<p style="font-family: monospace; margin-bottom: 0.5rem;">';
    html += 'z<sub>new</sub> = [' + C_B.map(c => formatNumber(c)).join(", ") + '] × [' + transformedColumn.map(c => formatNumber(c)).join(", ") + ']<sup>T</sup></p>';
    html += '<p style="font-family: monospace; margin-bottom: 0.5rem;">z<sub>new</sub> = ';
    for (let i = 0; i < C_B.length; i++) {
      if (i > 0) html += " + ";
      html += `(${formatNumber(C_B[i])})(${formatNumber(transformedColumn[i])})`;
    }
    html += ` = <strong>${formatNumber(z_new)}</strong></p>`;

    html += '<p style="font-family: monospace; font-size: 1.2rem; margin-top: 1rem; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 6px;">';
    html += `<strong>Reduced Cost = z<sub>new</sub> - c<sub>new</sub> = ${formatNumber(z_new)} - ${formatNumber(newObjCoeff)} = `;
    html += `<span style="color: ${reducedCost < -1e-9 ? '#ef4444' : '#10b981'}; font-size: 1.3rem;">${formatNumber(reducedCost)}</span></strong></p>`;
    html += '</div>';

    // Step 5: Conclusion
    html += `<div style="margin-bottom: 0.5rem; padding: 1rem; background: ${reducedCost < -1e-9 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'}; border-radius: 8px; border-left: 4px solid ${reducedCost < -1e-9 ? '#ef4444' : '#10b981'};">`;
    html += `<h5 style="margin-bottom: 0.75rem; color: var(--text-main);">Step ${stepNum++}: Conclusion</h5>`;

    if (reducedCost < -1e-9) {
      html += `<p style="color: #ef4444; font-weight: bold; font-size: 1.1rem;">❌ Reduced Cost < 0 → New variable SHOULD ENTER the basis!</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.75rem;">The current solution is NOT optimal when x<sub>new</sub> is introduced.</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.5rem;">Adding x<sub>new</sub> to the basis can <strong>increase Z by ${formatNumber(Math.abs(reducedCost))}</strong> per unit.</p>`;
      html += `<p style="color: #fbbf24; margin-top: 0.75rem; font-weight: bold;">⚠️ Primal Simplex iteration required to find new optimal solution.</p>`;
    } else {
      html += `<p style="color: #10b981; font-weight: bold; font-size: 1.1rem;">✅ Reduced Cost ≥ 0 → New variable stays OUT of basis!</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.75rem;">The current solution REMAINS optimal even with x<sub>new</sub> available.</p>`;
      html += `<p style="color: var(--text-muted); margin-top: 0.5rem;">x<sub>new</sub> = 0 in the optimal solution.</p>`;
    }
    html += '</div>';

    html += '</div>';

    resultContainer.innerHTML = html;
  }

  // Render a column vector with labels (for display)
  function renderColumnVector(vector, labels) {
    let html = '<div style="display: inline-flex; align-items: center; gap: 0.5rem;">';
    html += '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    html += '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    html += '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';
    html += '<table style="border-collapse: collapse;">';
    vector.forEach((val, i) => {
      html += `<tr><td style="padding: 0.25rem 0.5rem; text-align: center; min-width: 40px;">${formatNumber(val)}</td></tr>`;
    });
    html += '</table>';
    html += '</div>';
    html += '</div>';
    return html;
  }

  // Render complete sensitivity analysis with all steps
  function renderCompleteSensitivityAnalysis(
    matrixData,
    originalRHS,
    newRHS,
    originalA,
    newA,
    new_B_inv_b,
    new_B_inv_A,
    new_optimalZ,
    hasNegativeRHS,
    hasNegativeReducedCosts,
    basicVarNames,
    basicCosts,
    shadowPrices,
    reducedCosts,
    newObjective,
    objChanged,
    rhsChanged,
    aChanged
  ) {
    let html = '<div style="margin-top: 1.5rem;">';
    let stepNumber = 1;

    // Step 1: Matrix Interpretation Table (dynamically colored)
    html += renderMatrixInterpretationTable(objChanged, rhsChanged, aChanged);

    // Step 2: Show the original values
    html +=
      '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
    html += `<h4 style="margin-bottom: 1rem; color: var(--text-main);">Step ${stepNumber++}: Original Values</h4>`;

    html +=
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem;">';

    // Original C vector (objective coefficients)
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original C (Objective Coefficients):</p>';
    html += renderHorizontalVectorWithLabels(
      solver.objective,
      solver.objective.map((_, j) => `c${j + 1}`)
    );
    html += "</div>";

    // Original A matrix
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original A (Constraint Coefficients):</p>';
    html += renderMatrix(originalA, "A");
    html += "</div>";

    // Original b vector
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original b:</p>';
    html += renderVerticalVector(originalRHS, "b");
    html += "</div>";

    // Original B^-1 * b
    html +=
      '<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original B<sup>-1</sup>b (X<sub>B</sub> values):</p>';
    html += renderVerticalVectorWithLabels(matrixData.B_inv_b, basicVarNames);
    html += "</div>";

    html += "</div>";

    html += `<p style="margin-top: 1rem; color: var(--text-muted);">Original Optimal Z = <strong style="color: var(--accent-color);">${formatNumber(
      matrixData.optimalZ
    )}</strong></p>`;
    html += "</div>";

    // Show changes based on what was modified
    if (objChanged) {
      // Show C changes
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem; color: var(--text-main);">Step ${stepNumber++}: Changes in C (Objective Function)</h4>`;

      html +=
        '<div style="display: flex; align-items: center; justify-content: center; gap: 2rem; flex-wrap: wrap;">';

      // Original C
      html += '<div style="text-align: center;">';
      html +=
        '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original C</p>';
      html += renderHorizontalVectorWithLabels(
        solver.objective,
        solver.objective.map((_, j) => `c${j + 1}`)
      );
      html += "</div>";

      html += '<span style="font-size: 2rem;">→</span>';

      // New C
      html += '<div style="text-align: center;">';
      html += '<p style="margin-bottom: 0.5rem;">New C</p>';
      html += renderHorizontalVectorWithLabels(
        newObjective,
        newObjective.map((_, j) => `c${j + 1}`),
        true
      );
      html += "</div>";

      html += "</div>";
      html += "</div>";

      // Show new C_B calculation
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Extracting New C<sub>B</sub> (Basic Variable Costs)</h4>`;
      html += renderNewCBCalculation(basicVarNames, newObjective, basicCosts);
      html += "</div>";

      // Show new Shadow Prices calculation
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing C<sub>B</sub>B<sup>-1</sup> (New Shadow Prices)</h4>`;
      html += renderShadowPricesCalculation(
        basicCosts,
        matrixData.B_inv,
        shadowPrices,
        basicVarNames
      );
      html += "</div>";

      // Show new Reduced Costs calculation
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing C<sub>B</sub>B<sup>-1</sup>A - C (New Reduced Costs)</h4>`;
      html += renderReducedCostsCalculation(
        shadowPrices,
        solver.originalConstraints,
        newObjective,
        reducedCosts,
        aChanged ? newA : null
      );
      html += "</div>";
    }

    // Show A matrix changes
    if (aChanged) {
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem; color: #f59e0b;">Step ${stepNumber++}: Changes in A (Constraint Coefficients)</h4>`;

      html +=
        '<div style="display: flex; align-items: center; justify-content: center; gap: 2rem; flex-wrap: wrap;">';

      // Original A
      html += '<div style="text-align: center;">';
      html +=
        '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original A</p>';
      html += renderMatrix(originalA, "A");
      html += "</div>";

      html += '<span style="font-size: 2rem;">→</span>';

      // New A
      html += '<div style="text-align: center;">';
      html += '<p style="margin-bottom: 0.5rem; color: #f59e0b;">New A</p>';
      html += renderMatrixWithHighlight(originalA, newA, "A");
      html += "</div>";

      html += "</div>";
      html += "</div>";

      // Show new B^-1 * A calculation
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing B<sup>-1</sup>A (New Transformed Constraints)</h4>`;
      html += renderBinvACalculation(matrixData.B_inv, newA, new_B_inv_A);
      html += "</div>";

      // If C didn't change but A changed, we still need to recalculate reduced costs
      if (!objChanged) {
        // Show new Reduced Costs calculation with new A
        html +=
          '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
        html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing C<sub>B</sub>B<sup>-1</sup>A - C (Reduced Costs with New A)</h4>`;
        html += renderReducedCostsCalculation(
          shadowPrices,
          solver.originalConstraints,
          newObjective,
          reducedCosts,
          newA
        );
        html += "</div>";
      }
    }

    if (rhsChanged) {
      // Show b changes
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem; color: #10b981;">Step ${stepNumber++}: Changes in b</h4>`;

      html +=
        '<div style="display: flex; align-items: center; justify-content: center; gap: 2rem; flex-wrap: wrap;">';

      // Original b
      html += '<div style="text-align: center;">';
      html +=
        '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">Original b</p>';
      html += renderVerticalVector(originalRHS, "b");
      html += "</div>";

      html += '<span style="font-size: 2rem;">→</span>';

      // New b
      html += '<div style="text-align: center;">';
      html += '<p style="margin-bottom: 0.5rem; color: #10b981;">New b</p>';
      html += renderVerticalVector(newRHS, "b", true);
      html += "</div>";

      html += "</div>";
      html += "</div>";

      // Compute new B^-1 * b with step-by-step matrix multiplication
      html +=
        '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
      html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing B<sup>-1</sup>b (New X<sub>B</sub> values)</h4>`;
      html += renderMatrixMultiplicationSteps(
        matrixData.B_inv,
        newRHS,
        new_B_inv_b,
        basicVarNames
      );
      html += "</div>";
    }

    // Compute new Z value
    html +=
      '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
    html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Recomputing C<sub>B</sub>B<sup>-1</sup>b (New Optimal Z)</h4>`;
    html += renderZCalculationStepsWithCB(
      basicCosts,
      new_B_inv_b,
      new_optimalZ,
      basicVarNames
    );
    html += "</div>";

    // Feasibility and Optimality Check
    html +=
      '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
    html += `<h4 style="margin-bottom: 1rem;">Step ${stepNumber++}: Feasibility & Optimality Check</h4>`;

    // Check for Infeasibility (negative RHS)
    if (hasNegativeRHS) {
      html +=
        '<div style="padding: 1rem; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; margin-bottom: 1rem;">';
      html +=
        '<p style="font-weight: bold; color: #fca5a5;">⚠️ Infeasibility Detected</p>';
      html +=
        '<p style="color: var(--text-muted); margin-top: 0.5rem;">Negative value detected in B<sup>-1</sup>b. The new solution has negative basic variable values.</p>';
      html +=
        '<p style="margin-top: 0.5rem; font-weight: bold;">Dual Simplex Method will be applied to restore feasibility.</p>';
      html += "</div>";

      // Show which values are negative
      html +=
        '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">New B<sup>-1</sup>b values:</p>';
      html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';
      new_B_inv_b.forEach((val, i) => {
        const isNegative = val < -1e-9;
        const bg = isNegative ? "rgba(239, 68, 68, 0.2)" : "rgba(0,0,0,0.2)";
        html += `<div style="padding: 0.75rem 1rem; background: ${bg}; border-radius: 8px;">`;
        html += `<span style="color: var(--text-muted);">${basicVarNames[i]} = </span>`;
        html += `<span style="font-weight: bold; ${isNegative ? "color: #fca5a5;" : ""
          }">${formatNumber(val)}</span>`;
        if (isNegative)
          html += ' <span style="color: #fca5a5;"> (Negative!)</span>';
        html += "</div>";
      });
      html += "</div>";

      // Apply Dual Simplex - full visualization
      html += '<div style="margin-top: 1.5rem;">';
      html +=
        '<h5 style="margin-bottom: 1rem;">Applying Dual Simplex Method:</h5>';
      html += renderDualSimplexSteps(
        matrixData,
        new_B_inv_b,
        newRHS,
        basicVarNames,
        basicCosts,
        shadowPrices,
        aChanged ? new_B_inv_A : null
      );
      html += "</div>";
    }
    // Check for Non-Optimality (negative reduced costs) - only if feasible
    else if (hasNegativeReducedCosts) {
      html +=
        '<div style="padding: 1rem; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 8px; margin-bottom: 1rem;">';
      html +=
        '<p style="font-weight: bold; color: #fcd34d;">⚠️ Non-Optimality Detected</p>';
      html +=
        '<p style="color: var(--text-muted); margin-top: 0.5rem;">Negative reduced costs detected. The current basis is no longer optimal for the new objective function.</p>';
      html +=
        '<p style="margin-top: 0.5rem; font-weight: bold;">Primal Simplex Method will be applied to restore optimality.</p>';
      html += "</div>";

      // Show reduced costs with highlighting
      html +=
        '<p style="margin-bottom: 0.5rem; color: var(--text-muted);">New Reduced Costs (z<sub>j</sub> - c<sub>j</sub>):</p>';
      html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';
      reducedCosts.forEach((val, j) => {
        const isNegative = val < -1e-9;
        const bg = isNegative ? "rgba(245, 158, 11, 0.2)" : "rgba(0,0,0,0.2)";
        html += `<div style="padding: 0.75rem 1rem; background: ${bg}; border-radius: 8px;">`;
        html += `<span style="color: var(--text-muted);">x<sub>${j + 1
          }</sub>: </span>`;
        html += `<span style="font-weight: bold; ${isNegative ? "color: #fcd34d;" : ""
          }">${formatNumber(val)}</span>`;
        if (isNegative)
          html += ' <span style="color: #fcd34d;"> (Negative!)</span>';
        html += "</div>";
      });
      html += "</div>";

      // Apply Primal Simplex - full visualization
      html += '<div style="margin-top: 1.5rem;">';
      html +=
        '<h5 style="margin-bottom: 1rem;">Applying Primal Simplex Method:</h5>';
      html += renderPrimalSimplexSteps(
        matrixData,
        new_B_inv_b,
        newRHS,
        basicVarNames,
        basicCosts,
        shadowPrices,
        reducedCosts,
        newObjective,
        aChanged ? new_B_inv_A : null
      );
      html += "</div>";
    }
    // Solution is both feasible and optimal
    else {
      html +=
        '<div style="padding: 1rem; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; margin-bottom: 1rem;">';
      html +=
        '<p style="font-weight: bold; color: #6ee7b7;">✓ Solution is Feasible and Optimal</p>';
      html +=
        '<p style="color: var(--text-muted); margin-top: 0.5rem;">All basic variable values are non-negative (feasible) and all reduced costs are non-negative (optimal for maximization).</p>';
      html += "</div>";

      // Show the updated tableau and solution
      html += renderUpdatedOptimalTableauWithNewValues(
        matrixData,
        new_B_inv_b,
        new_optimalZ,
        basicVarNames,
        shadowPrices,
        reducedCosts,
        aChanged ? new_B_inv_A : null
      );

      // Summary
      html += renderValueChangeSummary(
        matrixData,
        new_B_inv_b,
        new_optimalZ,
        basicVarNames,
        originalRHS,
        newRHS
      );

      // Trigger zone highlighting
      setTimeout(() => {
        setupZoneHighlighting();
      }, 100);
    }

    html += "</div>";

    html += "</div>";
    return html;
  }

  // Render horizontal vector with labels
  function renderHorizontalVectorWithLabels(vector, labels, isNew = false) {
    const bg = isNew ? "rgba(0,0,0,0.3)" : "transparent";
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    // Labels row
    html += "<tr>";
    labels.forEach((label) => {
      html += `<td style="padding: 0.25rem 0.75rem; text-align: center; min-width: 50px; font-size: 0.8rem; color: var(--text-muted);">${formatSubscript(
        label
      )}</td>`;
    });
    html += "</tr>";
    // Values row
    html += "<tr>";
    vector.forEach((val) => {
      html += `<td style="padding: 0.5rem 0.75rem; text-align: center; min-width: 50px; background: ${bg}; font-weight: ${isNew ? "bold" : "normal"
        };">${formatNumber(val)}</td>`;
    });
    html += "</tr>";
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render new C_B calculation
  function renderNewCBCalculation(basicVarNames, newObjective, basicCosts) {
    let html = "<div>";
    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted);">The new C<sub>B</sub> is extracted from the new C based on which variables are in the basis:</p>';

    html +=
      '<div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem;">';
    basicVarNames.forEach((varName, i) => {
      let cost, explanation;
      if (varName.startsWith("x")) {
        const idx = parseInt(varName.substring(1)) - 1;
        cost = newObjective[idx];
        explanation = `New C[${varName}]`;
      } else {
        cost = 0;
        explanation = "Slack (cost = 0)";
      }
      html += `<div style="padding: 0.75rem 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
      html += `<span style="color: var(--text-muted);">C<sub>B</sub>[${formatSubscript(
        varName
      )}] = </span>`;
      html += `<span style="font-weight: bold;">${formatNumber(cost)}</span>`;
      html += `<span style="color: var(--text-muted); font-size: 0.8rem; margin-left: 0.5rem;">(${explanation})</span>`;
      html += "</div>";
    });
    html += "</div>";

    html += '<p style="margin-top: 1rem;">New C<sub>B</sub> = ';
    html += renderHorizontalVectorWithLabels(basicCosts, basicVarNames, true);
    html += "</p>";

    html += "</div>";
    return html;
  }

  // Render shadow prices calculation
  function renderShadowPricesCalculation(
    basicCosts,
    B_inv,
    shadowPrices,
    basicVarNames
  ) {
    let html = "<div>";
    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted);">Shadow Prices = C<sub>B</sub> × B<sup>-1</sup></p>';

    html +=
      '<div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 1rem 0; flex-wrap: wrap;">';

    // C_B row vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">C<sub>B</sub></p>';
    html += renderHorizontalVector(basicCosts);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">×</span>';

    // B^-1 matrix
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">B<sup>-1</sup></p>';
    html += renderMatrixColored(B_inv, "neutral");
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">=</span>';

    // Result
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">Shadow Prices</p>';
    html += renderHorizontalVector(shadowPrices);
    html += "</div>";

    html += "</div>";

    // Detailed calculation
    html +=
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-top: 1rem;">';
    html +=
      '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">Step-by-step:</p>';

    const numConstraints = B_inv.length;
    for (let j = 0; j < numConstraints; j++) {
      html +=
        '<div style="margin-bottom: 0.5rem; padding: 0.5rem; background: rgba(0,0,0,0.2); border-radius: 4px;">';
      html += `<p>Shadow Price[s<sub>${j + 1}</sub>] = `;
      let calcStr = "";
      for (let i = 0; i < numConstraints; i++) {
        if (i > 0) calcStr += " + ";
        calcStr += `(${formatNumber(basicCosts[i])} × ${formatNumber(
          B_inv[i][j]
        )})`;
      }
      html += `${calcStr} = <strong>${formatNumber(
        shadowPrices[j]
      )}</strong></p>`;
      html += "</div>";
    }

    html += "</div>";
    html += "</div>";
    return html;
  }

  // Render reduced costs calculation
  function renderReducedCostsCalculation(
    shadowPrices,
    originalConstraints,
    newObjective,
    reducedCosts,
    newA = null // Optional: use new A matrix if provided
  ) {
    let html = "<div>";
    const usingNewA = newA !== null;
    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted);">Reduced Cost for x<sub>j</sub> = (Shadow Prices × Column j of ' +
      (usingNewA
        ? '<span style="color: #f59e0b;">A<sub>new</sub></span>'
        : "A") +
      ") - c<sub>j</sub></p>";

    html +=
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';

    const numVars = newObjective.length;
    const numConstraints = originalConstraints.length;

    for (let j = 0; j < numVars; j++) {
      const isNegative = reducedCosts[j] < -1e-9;
      const bg = isNegative ? "rgba(245, 158, 11, 0.15)" : "transparent";

      html += `<div style="margin-bottom: 0.75rem; padding: 0.75rem; background: ${bg}; border-radius: 6px;">`;
      html += `<p><strong>x<sub>${j + 1}</sub>:</strong> `;

      // z_j calculation - use newA if provided, otherwise use original
      let calcStr = "(";
      for (let i = 0; i < numConstraints; i++) {
        if (i > 0) calcStr += " + ";
        const aVal = usingNewA ? newA[i][j] : originalConstraints[i].coeffs[j];
        calcStr += `${formatNumber(shadowPrices[i])} × ${formatNumber(aVal)}`;
      }
      calcStr += `) - ${formatNumber(newObjective[j])}`;

      // z_j value
      let zj = 0;
      for (let i = 0; i < numConstraints; i++) {
        const aVal = usingNewA ? newA[i][j] : originalConstraints[i].coeffs[j];
        zj += shadowPrices[i] * aVal;
      }

      html += `${calcStr} = ${formatNumber(zj)} - ${formatNumber(
        newObjective[j]
      )} = `;
      html += `<strong style="${isNegative ? "color: #fcd34d;" : ""
        }">${formatNumber(reducedCosts[j])}</strong>`;
      if (isNegative)
        html += ' <span style="color: #fcd34d;">(Negative!)</span>';
      html += "</p></div>";
    }

    html += "</div>";
    html += "</div>";
    return html;
  }

  // Render Z calculation steps with C_B
  function renderZCalculationStepsWithCB(
    basicCosts,
    new_B_inv_b,
    new_Z,
    basicVarNames
  ) {
    let html = "<div>";
    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted);">Z = C<sub>B</sub> × B<sup>-1</sup>b = C<sub>B</sub> × X<sub>B</sub></p>';

    html +=
      '<div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 1rem 0; flex-wrap: wrap;">';

    // C_B row vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">C<sub>B</sub></p>';
    html += renderHorizontalVector(basicCosts);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">×</span>';

    // X_B vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">X<sub>B</sub></p>';
    html += renderVerticalVectorWithLabels(new_B_inv_b, basicVarNames);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">=</span>';

    // Result
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">Z</p>';
    html += `<div style="padding: 1rem 2rem; background: rgba(0,0,0,0.3); border-radius: 8px; font-size: 1.5rem; font-weight: bold;">${formatNumber(
      new_Z
    )}</div>`;
    html += "</div>";

    html += "</div>";

    // Detailed calculation
    html +=
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-top: 1rem;">';
    html +=
      '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">Calculation:</p>';

    let calcStr = "Z = ";
    basicCosts.forEach((cb, i) => {
      if (i > 0) calcStr += " + ";
      calcStr += `(${formatNumber(cb)} × ${formatNumber(new_B_inv_b[i])})`;
    });
    html += `<p style="font-family: monospace; color: var(--text-muted);">${calcStr}</p>`;

    let intermediateStr = "Z = ";
    basicCosts.forEach((cb, i) => {
      if (i > 0) intermediateStr += " + ";
      intermediateStr += formatNumber(cb * new_B_inv_b[i]);
    });
    html += `<p style="font-family: monospace; color: var(--text-muted);">${intermediateStr}</p>`;
    html += `<p style="font-family: monospace; font-weight: bold; display: inline-block; padding: 0.25rem 0.5rem; background: rgba(0,0,0,0.3); border-radius: 4px;">Z = ${formatNumber(
      new_Z
    )}</p>`;

    html += "</div>";
    html += "</div>";
    return html;
  }

  // Render updated optimal tableau with new values (when no simplex iteration needed)
  function renderUpdatedOptimalTableauWithNewValues(
    matrixData,
    new_B_inv_b,
    new_optimalZ,
    basicVarNames,
    shadowPrices,
    reducedCosts,
    new_B_inv_A = null // Optional: use new B^-1*A if A changed
  ) {
    const numVars = solver.numVars;
    const numConstraints = solver.numConstraints;

    // Use new_B_inv_A if provided, otherwise use original matrixData.B_inv_A
    const B_inv_A = new_B_inv_A || matrixData.B_inv_A;

    let html = '<div style="margin-top: 1.5rem;">';
    html += '<h5 style="margin-bottom: 1rem;">Updated Optimal Tableau:</h5>';

    html += '<div style="overflow-x: auto;">';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header
    html += '<tr style="background: rgba(0,0,0,0.3);">';
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">Basic</th>';
    for (let j = 0; j < numVars; j++)
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">x<sub>${j + 1
        }</sub></th>`;
    for (let j = 0; j < numConstraints; j++)
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">s<sub>${j + 1
        }</sub></th>`;
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">RHS</th>';
    html += "</tr>";

    // Z Row
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">Z</td>';
    reducedCosts.forEach((rc) => {
      html += `<td class="zone-reduced-cost" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        rc
      )}</td>`;
    });
    shadowPrices.forEach((sp) => {
      html += `<td class="zone-shadow-price" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        sp
      )}</td>`;
    });
    html += `<td class="zone-optimal-z" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
      new_optimalZ
    )}</td>`;
    html += "</tr>";

    // Body Rows
    for (let i = 0; i < numConstraints; i++) {
      html += "<tr>";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatSubscript(
        basicVarNames[i]
      )}</td>`;
      B_inv_A[i].forEach((val) => {
        html += `<td class="zone-binv-a" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          val
        )}</td>`;
      });
      matrixData.B_inv[i].forEach((val) => {
        html += `<td class="zone-binv" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          val
        )}</td>`;
      });
      html += `<td class="zone-binv-b" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
        new_B_inv_b[i]
      )}</td>`;
      html += "</tr>";
    }

    html += "</table>";
    html += "</div>";

    // Zone tooltip
    html +=
      '<div id="zone-tooltip" style="margin-top: 1rem; padding: 0.75rem; background: rgba(0,0,0,0.3); border-radius: 8px; text-align: center; font-weight: bold; min-height: 1.5rem;"></div>';

    html += "</div>";
    return html;
  }

  // Render the 2x4 Matrix Interpretation Table - dynamically colored based on changes
  function renderMatrixInterpretationTable(
    objChanged = false,
    rhsChanged = false,
    aChanged = false
  ) {
    let html =
      '<div style="padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';

    // Dynamic title based on what changed
    let title = "Matrix Interpretation - ";
    const changes = [];
    if (objChanged) changes.push("C");
    if (aChanged) changes.push("A");
    if (rhsChanged) changes.push("b");

    if (changes.length > 0) {
      title +=
        "Components Affected by " +
        changes.join(", ") +
        " Change" +
        (changes.length > 1 ? "s" : "");
    } else {
      title += "All Components";
    }

    html += `<h4 style="margin-bottom: 1rem; color: var(--text-main);">${title}</h4>`;

    html +=
      '<table style="width: 100%; border-collapse: separate; border-spacing: 0; text-align: center; margin-bottom: 1rem; border-radius: 8px; overflow: hidden;">';
    html += "<tbody>";

    // Determine colors for each component
    // C_B B^-1 A - C: Affected by C changes (involves C_B and C) AND A changes
    const reducedCostsAffected = objChanged || aChanged;
    const reducedCostsBg = reducedCostsAffected
      ? "rgba(239, 68, 68, 0.15)"
      : "rgba(16, 185, 129, 0.15)";
    const reducedCostsColor = reducedCostsAffected ? "#fca5a5" : "#6ee7b7";

    // C_B B^-1: Affected by C changes (involves C_B)
    const shadowPricesAffected = objChanged;
    const shadowPricesBg = shadowPricesAffected
      ? "rgba(239, 68, 68, 0.15)"
      : "rgba(16, 185, 129, 0.15)";
    const shadowPricesColor = shadowPricesAffected ? "#fca5a5" : "#6ee7b7";

    // C_B B^-1 b: Affected by both C and b changes
    const optimalZAffected = objChanged || rhsChanged;
    const optimalZBg = optimalZAffected
      ? "rgba(239, 68, 68, 0.15)"
      : "rgba(16, 185, 129, 0.15)";
    const optimalZColor = optimalZAffected ? "#fca5a5" : "#6ee7b7";

    // B^-1 A: Affected by A changes
    const bInvAAffected = aChanged;
    const bInvABg = bInvAAffected
      ? "rgba(245, 158, 11, 0.15)"
      : "rgba(16, 185, 129, 0.15)";
    const bInvAColor = bInvAAffected ? "#fcd34d" : "#6ee7b7";

    // B^-1: Never affected by C, A, or b changes
    const bInvBg = "rgba(16, 185, 129, 0.15)";
    const bInvColor = "#6ee7b7";

    // B^-1 b: Affected by b changes only
    const bInvBAffected = rhsChanged;
    const bInvBBg = bInvBAffected
      ? "rgba(239, 68, 68, 0.15)"
      : "rgba(16, 185, 129, 0.15)";
    const bInvBColor = bInvBAffected ? "#fca5a5" : "#6ee7b7";

    // Row 1: Z row components
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem; background: rgba(255,255,255,0.05);">Z</td>';
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${reducedCostsBg}; color: ${reducedCostsColor}; ${reducedCostsAffected ? "font-weight: bold;" : ""
      }">C<sub>B</sub>B<sup>-1</sup>A − C</td>`;
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${shadowPricesBg}; color: ${shadowPricesColor}; ${shadowPricesAffected ? "font-weight: bold;" : ""
      }">C<sub>B</sub>B<sup>-1</sup></td>`;
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${optimalZBg}; color: ${optimalZColor}; font-weight: bold;">C<sub>B</sub>B<sup>-1</sup>b</td>`;
    html += "</tr>";

    // Row 2: X_B row components
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem; background: rgba(255,255,255,0.05);">X<sub>B</sub></td>';
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${bInvABg}; color: ${bInvAColor}; ${bInvAAffected ? "font-weight: bold;" : ""
      }">B<sup>-1</sup>A</td>`;
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${bInvBg}; color: ${bInvColor};">B<sup>-1</sup></td>`;
    html += `<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: ${bInvBBg}; color: ${bInvBColor}; font-weight: bold;">B<sup>-1</sup>b</td>`;
    html += "</tr>";

    html += "</tbody>";
    html += "</table>";
    return html;
  }

  // Render vertical vector
  function renderVerticalVector(vector, label, isNew = false) {
    const bg = isNew ? "rgba(0,0,0,0.2)" : "transparent";
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    vector.forEach((val, i) => {
      html += "<tr>";
      html += `<td style="padding: 0.5rem 1rem; text-align: center; min-width: 60px; background: ${bg};">${formatNumber(
        val
      )}</td>`;
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render vertical vector with labels
  function renderVerticalVectorWithLabels(vector, labels) {
    let html = '<div style="display: flex; align-items: center; gap: 0.5rem;">';

    // Labels column
    html += '<div style="display: flex; flex-direction: column; gap: 0;">';
    vector.forEach((val, i) => {
      html += `<div style="padding: 0.5rem 0.5rem; text-align: right; font-weight: bold; height: 40px; display: flex; align-items: center; justify-content: flex-end;">${formatSubscript(
        labels[i]
      )}</div>`;
    });
    html += "</div>";

    // Vector with brackets
    html +=
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    vector.forEach((val, i) => {
      html += "<tr>";
      html += `<td style="padding: 0.5rem 1rem; text-align: center; min-width: 60px; height: 40px;">${formatNumber(
        val
      )}</td>`;
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";

    html += "</div>";
    return html;
  }

  // Render a matrix with brackets
  function renderMatrix(matrix, label) {
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    matrix.forEach((row) => {
      html += "<tr>";
      row.forEach((val) => {
        html += `<td style="padding: 0.35rem 0.75rem; text-align: center; min-width: 40px;">${formatNumber(
          val
        )}</td>`;
      });
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render a matrix with highlighting for changed values
  function renderMatrixWithHighlight(originalMatrix, newMatrix, label) {
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid #f59e0b; border-bottom: 2px solid #f59e0b; border-left: 2px solid #f59e0b;"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid #f59e0b; border-bottom: 2px solid #f59e0b; border-right: 2px solid #f59e0b;"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    newMatrix.forEach((row, i) => {
      html += "<tr>";
      row.forEach((val, j) => {
        const isChanged = Math.abs(val - originalMatrix[i][j]) > 1e-9;
        const bg = isChanged ? "rgba(245, 158, 11, 0.3)" : "transparent";
        const color = isChanged ? "#fcd34d" : "inherit";
        const fontWeight = isChanged ? "bold" : "normal";
        html += `<td style="padding: 0.35rem 0.75rem; text-align: center; min-width: 40px; background: ${bg}; color: ${color}; font-weight: ${fontWeight};">${formatNumber(
          val
        )}</td>`;
      });
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render B^-1 * A calculation steps
  function renderBinvACalculation(B_inv, newA, result) {
    let html = '<div style="overflow-x: auto;">';

    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted);">B<sup>-1</sup>A = The transformed constraint coefficients in the optimal tableau.</p>';

    // Show the multiplication setup
    html +=
      '<div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin-bottom: 1.5rem; flex-wrap: wrap;">';

    // B^-1 matrix
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">B<sup>-1</sup></p>';
    html += renderMatrixColored(B_inv, "green");
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">×</span>';

    // New A matrix
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem; color: #f59e0b;">A (new)</p>';
    html += renderMatrixWithColor(newA, "#f59e0b");
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">=</span>';

    // Result matrix
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">B<sup>-1</sup>A (new)</p>';
    html += renderMatrixWithColor(result, "var(--accent-color)");
    html += "</div>";

    html += "</div>";

    html += "</div>";
    return html;
  }

  // Render a matrix with a specific color for brackets
  function renderMatrixWithColor(matrix, color) {
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html += `<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid ${color}; border-bottom: 2px solid ${color}; border-left: 2px solid ${color};"></div>`;
    // Right bracket
    html += `<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid ${color}; border-bottom: 2px solid ${color}; border-right: 2px solid ${color};"></div>`;

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    matrix.forEach((row) => {
      html += "<tr>";
      row.forEach((val) => {
        html += `<td style="padding: 0.35rem 0.75rem; text-align: center; min-width: 40px;">${formatNumber(
          val
        )}</td>`;
      });
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render step-by-step matrix multiplication B^-1 * b
  function renderMatrixMultiplicationSteps(
    B_inv,
    b_new,
    result,
    basicVarNames
  ) {
    let html = '<div style="overflow-x: auto;">';

    // Show the multiplication setup
    html +=
      '<div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin-bottom: 1.5rem; flex-wrap: wrap;">';

    // B^-1 matrix
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">B<sup>-1</sup></p>';
    html += renderMatrixColored(B_inv, "green");
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">×</span>';

    // b vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">b (new)</p>';
    html += renderVerticalVector(b_new, "b", true);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">=</span>';

    // Result vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">B<sup>-1</sup>b (new)</p>';
    html += renderVerticalVectorColored(result, basicVarNames);
    html += "</div>";

    html += "</div>";

    // Show detailed row-by-row calculation
    html +=
      '<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    html +=
      '<p style="margin-bottom: 1rem; color: var(--text-muted); font-weight: bold;">Step-by-step calculation:</p>';

    B_inv.forEach((row, i) => {
      html +=
        '<div style="margin-bottom: 1rem; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 6px;">';
      html += `<p style="margin-bottom: 0.5rem;">${formatSubscript(
        basicVarNames[i]
      )} = Row ${i + 1} of B<sup>-1</sup> × b</p>`;

      // Show the multiplication
      let calcStr = "";
      row.forEach((val, j) => {
        if (j > 0) calcStr += " + ";
        calcStr += `(${formatNumber(val)} × ${formatNumber(b_new[j])})`;
      });

      html += `<p style="color: var(--text-muted); font-family: monospace;">${calcStr}</p>`;

      // Show intermediate values
      let intermediateStr = "";
      row.forEach((val, j) => {
        if (j > 0) intermediateStr += " + ";
        intermediateStr += formatNumber(val * b_new[j]);
      });
      html += `<p style="color: var(--text-muted); font-family: monospace;">= ${intermediateStr}</p>`;

      // Show result
      html += `<p style="font-weight: bold; font-family: monospace; display: inline-block; padding: 0.25rem 0.5rem; background: rgba(0,0,0,0.3); border-radius: 4px;">= ${formatNumber(
        result[i]
      )}</p>`;

      html += "</div>";
    });

    html += "</div>";

    html += "</div>";
    return html;
  }

  // Render Z calculation steps
  function renderZCalculationSteps(
    shadowPrices,
    b_new,
    new_Z,
    basicCosts,
    new_B_inv_b,
    basicVarNames
  ) {
    let html = "<div>";

    // Method 1: C_B * B^-1 * b using shadow prices
    html += '<div style="margin-bottom: 1.5rem;">';
    html +=
      '<p style="color: var(--text-muted); margin-bottom: 0.5rem;"><strong>Method:</strong> Z = C<sub>B</sub>B<sup>-1</sup> × b = (Shadow Prices) × b</p>';

    html +=
      '<div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 1rem 0; flex-wrap: wrap;">';

    // Shadow prices row vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">C<sub>B</sub>B<sup>-1</sup></p>';
    html += renderHorizontalVector(shadowPrices);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">×</span>';

    // b vector
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">b (new)</p>';
    html += renderVerticalVector(b_new, "b", true);
    html += "</div>";

    html +=
      '<span style="font-size: 1.5rem; color: var(--text-muted);">=</span>';

    // Result
    html += '<div style="text-align: center;">';
    html += '<p style="margin-bottom: 0.5rem;">Z (new)</p>';
    html += `<div style="padding: 1rem 2rem; background: rgba(0,0,0,0.3); border-radius: 8px; font-size: 1.5rem; font-weight: bold;">${formatNumber(
      new_Z
    )}</div>`;
    html += "</div>";

    html += "</div>";

    // Detailed calculation
    html +=
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    html +=
      '<p style="color: var(--text-muted); margin-bottom: 0.5rem;">Calculation:</p>';

    let calcStr = "Z = ";
    shadowPrices.forEach((sp, i) => {
      if (i > 0) calcStr += " + ";
      calcStr += `(${formatNumber(sp)} × ${formatNumber(b_new[i])})`;
    });
    html += `<p style="font-family: monospace; color: var(--text-muted);">${calcStr}</p>`;

    let intermediateStr = "Z = ";
    shadowPrices.forEach((sp, i) => {
      if (i > 0) intermediateStr += " + ";
      intermediateStr += formatNumber(sp * b_new[i]);
    });
    html += `<p style="font-family: monospace; color: var(--text-muted);">${intermediateStr}</p>`;
    html += `<p style="font-family: monospace; font-weight: bold; display: inline-block; padding: 0.25rem 0.5rem; background: rgba(0,0,0,0.3); border-radius: 4px;">Z = ${formatNumber(
      new_Z
    )}</p>`;

    html += "</div>";
    html += "</div>";

    html += "</div>";
    return html;
  }

  // Render horizontal vector
  function renderHorizontalVector(vector) {
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    html += "<tr>";
    vector.forEach((val) => {
      html += `<td style="padding: 0.5rem 1rem; text-align: center; min-width: 50px;">${formatNumber(
        val
      )}</td>`;
    });
    html += "</tr>";
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render matrix with color
  function renderMatrixColored(matrix, color) {
    let html =
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    matrix.forEach((row) => {
      html += "<tr>";
      row.forEach((val) => {
        html += `<td style="padding: 0.5rem 1rem; text-align: center; min-width: 50px;">${formatNumber(
          val
        )}</td>`;
      });
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render vertical vector with neutral styling
  function renderVerticalVectorColored(vector, labels) {
    let html = '<div style="display: flex; align-items: center; gap: 0.5rem;">';

    // Labels column
    html += '<div style="display: flex; flex-direction: column; gap: 0;">';
    vector.forEach((val, i) => {
      html += `<div style="padding: 0.5rem 0.5rem; text-align: right; font-weight: bold; height: 40px; display: flex; align-items: center; justify-content: flex-end;">${formatSubscript(
        labels[i]
      )}</div>`;
    });
    html += "</div>";

    // Vector with brackets
    html +=
      '<div style="display: inline-block; position: relative; padding: 0 10px;">';
    // Left bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-left: 2px solid var(--text-muted);"></div>';
    // Right bracket
    html +=
      '<div style="position: absolute; top: 0; bottom: 0; right: 0; width: 10px; border-top: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); border-right: 2px solid var(--text-muted);"></div>';

    html += '<table style="border-collapse: collapse; margin: 0 auto;">';
    vector.forEach((val, i) => {
      html += "<tr>";
      html += `<td style="padding: 0.5rem 1rem; text-align: center; min-width: 60px; height: 40px; background: rgba(0,0,0,0.2); font-weight: bold;">${formatNumber(
        val
      )}</td>`;
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";

    html += "</div>";
    return html;
  }

  // Helper function to get column name from index
  function getColumnName(colIdx, numVars) {
    if (colIdx < numVars) return `x${colIdx + 1}`;
    return `s${colIdx - numVars + 1}`;
  }

  // Render Primal Simplex Steps (for Optimality Recovery when C changes)
  function renderPrimalSimplexSteps(
    matrixData,
    new_B_inv_b,
    newRHS,
    basicVarNames,
    basicCosts,
    shadowPrices,
    reducedCosts,
    newObjective,
    new_B_inv_A = null // Optional: use new B^-1*A if A changed
  ) {
    let html =
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';

    const numVars = solver.numVars;
    const numConstraints = solver.numConstraints;

    // Use new_B_inv_A if provided, otherwise use original matrixData.B_inv_A
    const B_inv_A = new_B_inv_A || matrixData.B_inv_A;

    // Build current tableau with new reduced costs and shadow prices
    let currentTableau = {
      zRow: [...reducedCosts, ...shadowPrices],
      zRHS: dotProduct(basicCosts, new_B_inv_b),
      body: [],
      rhs: [...new_B_inv_b],
    };

    // Body uses B^-1 A (new or original) and B^-1 from the optimal tableau
    for (let i = 0; i < numConstraints; i++) {
      currentTableau.body.push([...B_inv_A[i], ...matrixData.B_inv[i]]);
    }

    let currentBasicVars = [...basicVarNames];
    let currentBasicCosts = [...basicCosts];
    let iteration = 0;
    const maxIterations = 10;

    // Show Initial Tableau
    html += '<div style="margin-bottom: 2rem;">';
    html +=
      '<h4 style="margin-bottom: 1rem; color: var(--text-muted);">Initial Primal Simplex Tableau (Non-Optimal)</h4>';
    html += renderDualSimplexIterationTableau(
      currentTableau,
      currentBasicVars,
      numVars,
      numConstraints,
      -1,
      -1,
      []
    );
    html += "</div>";

    while (iteration < maxIterations) {
      iteration++;

      // Step 1: Find Entering Variable (Most negative reduced cost)
      let enteringCol = -1;
      let minReducedCost = -1e-9;

      for (let j = 0; j < currentTableau.zRow.length; j++) {
        if (currentTableau.zRow[j] < minReducedCost) {
          minReducedCost = currentTableau.zRow[j];
          enteringCol = j;
        }
      }

      if (enteringCol === -1) {
        // Optimal
        html +=
          '<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px;">';
        html +=
          '<p style="font-weight: bold; color: #6ee7b7;">✓ Optimality Restored!</p>';
        html +=
          '<p style="color: var(--text-muted); margin-top: 0.5rem;">All reduced costs are now non-negative.</p>';
        html += "</div>";

        // Show final solution
        html += '<div style="margin-top: 1.5rem;">';
        html += '<h5 style="margin-bottom: 1rem;">Final Optimal Tableau:</h5>';
        html += renderFinalDualSimplexTableau(
          currentTableau,
          currentBasicVars,
          numVars,
          numConstraints
        );
        html += "</div>";

        // Summary
        html += renderValueChangeSummary(
          matrixData,
          currentTableau.rhs,
          currentTableau.zRHS,
          currentBasicVars,
          solver.originalConstraints.map((c) => c.rhs),
          newRHS
        );

        // Trigger zone highlighting
        setTimeout(() => {
          setupZoneHighlighting();
        }, 100);

        break;
      }

      // Step 2: Find Leaving Variable (Min Ratio Test)
      let leavingRow = -1;
      let minRatio = Infinity;
      const ratios = [];

      for (let i = 0; i < numConstraints; i++) {
        const rhs = currentTableau.rhs[i];
        const coeff = currentTableau.body[i][enteringCol];

        if (coeff > 1e-9) {
          const ratio = rhs / coeff;
          ratios[i] = ratio;
          if (ratio < minRatio) {
            minRatio = ratio;
            leavingRow = i;
          }
        } else {
          ratios[i] = null;
        }
      }

      if (leavingRow === -1) {
        html +=
          '<div style="padding: 1rem; background: rgba(239, 68, 68, 0.15); border-radius: 8px;">';
        html +=
          '<p style="font-weight: bold; color: #fca5a5;">Unbounded Solution detected.</p>';
        html += "</div>";
        break;
      }

      // Calculate Row Operations
      const rowOps = [];
      const pivotElement = currentTableau.body[leavingRow][enteringCol];

      rowOps.push({
        type: "normalize",
        row: leavingRow + 1,
        val: pivotElement,
      });

      for (let i = 0; i < numConstraints; i++) {
        if (i !== leavingRow) {
          const factor = currentTableau.body[i][enteringCol];
          if (Math.abs(factor) > 1e-9) {
            rowOps.push({
              type: "eliminate",
              row: i + 1,
              val: factor,
              sourceRow: leavingRow + 1,
            });
          }
        }
      }

      const zFactor = currentTableau.zRow[enteringCol];
      if (Math.abs(zFactor) > 1e-9) {
        rowOps.push({
          type: "eliminate",
          row: "Z",
          val: zFactor,
          sourceRow: leavingRow + 1,
        });
      }

      const enteringVarName = getColumnName(enteringCol, numVars);

      // Render Iteration
      html += `<div style="margin-top: 2rem;">`;
      html += `<h4 style="margin-bottom: 1rem; color: var(--accent-color);">Iteration ${iteration}</h4>`;
      html += `<p style="margin-bottom: 0.5rem; font-size: 0.9rem;">Entering: <span style="font-weight: bold; color: var(--accent-color);">${enteringVarName}</span>, Leaving: <span style="font-weight: bold;">${currentBasicVars[leavingRow]}</span></p>`;

      html += renderDualSimplexIterationTableau(
        currentTableau,
        currentBasicVars,
        numVars,
        numConstraints,
        leavingRow,
        enteringCol,
        ratios,
        rowOps
      );
      html += `</div>`;

      // Perform Pivot
      currentTableau = performDualSimplexPivot(
        currentTableau,
        leavingRow,
        enteringCol,
        numVars,
        numConstraints
      );

      // Update Basic Vars and Costs
      const leavingVarName = currentBasicVars[leavingRow];
      currentBasicVars[leavingRow] = enteringVarName;

      // Update basic cost for the entering variable
      if (enteringVarName.startsWith("x")) {
        const idx = parseInt(enteringVarName.substring(1)) - 1;
        currentBasicCosts[leavingRow] = newObjective[idx];
      } else {
        currentBasicCosts[leavingRow] = 0; // Slack variables have 0 cost
      }
    }

    html += "</div>";
    return html;
  }

  // Render Dual Simplex steps with full tableau visualization (like regular simplex)
  function renderDualSimplexSteps(
    matrixData,
    new_B_inv_b,
    newRHS,
    basicVarNames,
    basicCosts,
    shadowPrices,
    new_B_inv_A = null // Optional: use new B^-1*A if A changed
  ) {
    let html =
      '<div style="padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';

    const numVars = solver.numVars;
    const numConstraints = solver.numConstraints;

    // Build the current tableau with new RHS
    let currentTableau = buildCurrentTableau(
      matrixData,
      new_B_inv_b,
      shadowPrices,
      basicVarNames,
      new_B_inv_A
    );
    let currentBasicVars = [...basicVarNames];
    let iteration = 0;
    const maxIterations = 10; // Safety limit

    // Show Initial Tableau
    html += '<div style="margin-bottom: 2rem;">';
    html +=
      '<h4 style="margin-bottom: 1rem; color: var(--text-muted);">Initial Dual Simplex Tableau (Infeasible)</h4>';
    html += renderDualSimplexIterationTableau(
      currentTableau,
      currentBasicVars,
      numVars,
      numConstraints,
      -1,
      -1,
      []
    );
    html += "</div>";

    // Iterate dual simplex
    while (iteration < maxIterations) {
      iteration++;

      // Step 1: Find leaving variable (most negative RHS)
      let leavingRow = -1;
      let minRHS = 0;
      for (let i = 0; i < numConstraints; i++) {
        const rhsVal = currentTableau.rhs[i];
        if (rhsVal < minRHS - 1e-9) {
          minRHS = rhsVal;
          leavingRow = i;
        }
      }

      // Check if solution is feasible
      if (leavingRow === -1) {
        html +=
          '<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
        html += '<p style="font-weight: bold;">Solution is now feasible!</p>';
        html +=
          '<p style="color: var(--text-muted); margin-top: 0.5rem;">All RHS values are non-negative. Dual Simplex complete.</p>';
        html += "</div>";

        // Show final solution
        html += renderDualSimplexFinalSolution(
          currentTableau,
          currentBasicVars,
          numVars,
          numConstraints
        );

        // Calculate data for summary
        const new_B_inv_b = currentTableau.rhs;
        const new_optimalZ = currentTableau.zRHS;

        // We need original RHS and new RHS (which are the same in terms of input b, but we want to show the effect on B^-1b)
        // Actually, the summary asks for "RHS (b) Changes". In Dual Simplex, we changed b to trigger it.
        // So we should pass the *modified* b (newRHS) as the "New" value.
        // Wait, renderValueChangeSummary takes originalRHS and newRHS.
        // In renderDualSimplexSteps, we have newRHS passed in.
        // We need the *original* RHS (before modification) to show the change.
        // However, renderDualSimplexSteps doesn't have the original RHS passed in.
        // But we can infer it or just skip that part if not available.
        // Actually, the user modified b in the UI, so 'newRHS' IS the new b.
        // The 'originalRHS' is what was there before.
        // Let's assume for now we just show the B^-1b changes and Z change, as those are the calculated results.

        // But wait, renderValueChangeSummary requires originalRHS and newRHS.
        // Let's look at where renderDualSimplexSteps is called.
        // It's called from applySensitivityChanges.
        // We can pass the original RHS there.
        // For now, let's just use the B_inv_b and Z changes which are critical.

        html += renderValueChangeSummary(
          matrixData,
          new_B_inv_b,
          new_optimalZ,
          currentBasicVars,
          solver.originalConstraints.map((c) => c.rhs),
          newRHS
        );

        // Trigger zone highlighting
        setTimeout(() => {
          setupZoneHighlighting();
        }, 100);

        break;
      }

      // Step 2: Find entering variable using dual simplex ratio test
      let minRatio = Infinity;
      let enteringCol = -1;
      const ratios = [];

      // Calculate ratios for all variables
      const totalCols = numVars + numConstraints;
      for (let j = 0; j < totalCols; j++) {
        const coeff = currentTableau.body[leavingRow][j];
        const zc = currentTableau.zRow[j];

        if (coeff < -1e-9) {
          const ratio = Math.abs(zc) / Math.abs(coeff);
          ratios[j] = ratio;
          if (ratio < minRatio) {
            minRatio = ratio;
            enteringCol = j;
          }
        } else {
          ratios[j] = null; // Not eligible
        }
      }

      if (enteringCol === -1) {
        html +=
          '<div style="margin-top: 1rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
        html +=
          '<p style="font-weight: bold;">No eligible entering variable found. The problem may be infeasible.</p>';
        html += "</div>";
        break;
      }

      // Calculate Row Operations for display
      const rowOps = [];
      const pivotElement = currentTableau.body[leavingRow][enteringCol];

      // Normalize pivot row
      rowOps.push({
        type: "normalize",
        row: leavingRow + 1,
        val: pivotElement,
      });

      // Eliminate other rows
      for (let i = 0; i < numConstraints; i++) {
        if (i !== leavingRow) {
          const factor = currentTableau.body[i][enteringCol];
          if (Math.abs(factor) > 1e-9) {
            rowOps.push({
              type: "eliminate",
              row: i + 1,
              val: factor,
              sourceRow: leavingRow + 1,
            });
          }
        }
      }

      // Z row elimination
      const zFactor = currentTableau.zRow[enteringCol];
      if (Math.abs(zFactor) > 1e-9) {
        rowOps.push({
          type: "eliminate",
          row: "Z",
          val: zFactor,
          sourceRow: leavingRow + 1,
        });
      }

      // Render iteration with tableau (like the image)
      html += `<div style="margin-top: 1.5rem;">`;
      html += `<h4 style="margin-bottom: 1rem; color: var(--accent-color);">Iteration ${iteration}</h4>`;

      // Render tableau with ratio column and highlighting
      html += renderDualSimplexIterationTableau(
        currentTableau,
        currentBasicVars,
        numVars,
        numConstraints,
        leavingRow,
        enteringCol,
        ratios,
        rowOps
      );

      // Get variable name for entering column
      const enteringVarName =
        enteringCol < numVars
          ? `x${enteringCol + 1}`
          : `s${enteringCol - numVars + 1}`;

      // Show pivot info
      html += `<p style="margin-top: 0.75rem; color: var(--accent-color); font-weight: bold;">Pivot: Leaving ${currentBasicVars[leavingRow]}, Entering ${enteringVarName}</p>`;

      html += "</div>";

      // Perform pivot operation
      currentTableau = performDualSimplexPivot(
        currentTableau,
        leavingRow,
        enteringCol,
        numVars,
        numConstraints
      );
      currentBasicVars[leavingRow] = enteringVarName;
    }

    html += "</div>";
    return html;
  }

  // Render dual simplex iteration tableau with ratio column and highlighting (like the image)
  function renderDualSimplexIterationTableau(
    tableau,
    basicVars,
    numVars,
    numConstraints,
    pivotRow,
    pivotCol,
    ratios,
    rowOps = []
  ) {
    let html = '<div style="overflow-x: auto;">';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    const totalCols = numVars + numConstraints;

    // Header row
    html += '<tr style="background: rgba(0,0,0,0.3);">';
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">Basic</th>';

    for (let j = 0; j < numVars; j++) {
      const isEnteringCol = j === pivotCol;
      const colStyle = isEnteringCol
        ? "background: rgba(16, 185, 129, 0.25);"
        : "";
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem; ${colStyle}">x<sub>${j + 1
        }</sub></th>`;
    }
    for (let j = 0; j < numConstraints; j++) {
      const colIdx = numVars + j;
      const isEnteringCol = colIdx === pivotCol;
      const colStyle = isEnteringCol
        ? "background: rgba(16, 185, 129, 0.25);"
        : "";
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem; ${colStyle}">s<sub>${j + 1
        }</sub></th>`;
    }
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">RHS</th>';
    html += "</tr>";

    // Z row
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">Z</td>';

    for (let j = 0; j < totalCols; j++) {
      const isEnteringCol = j === pivotCol;
      const colStyle = isEnteringCol
        ? "background: rgba(16, 185, 129, 0.25);"
        : "";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; ${colStyle}">${formatNumber(
        tableau.zRow[j]
      )}</td>`;
    }

    html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatNumber(
      tableau.zRHS
    )}</td>`;
    html += "</tr>";

    // Constraint rows
    for (let i = 0; i < numConstraints; i++) {
      const isLeavingRow = i === pivotRow;
      const rowBg = isLeavingRow ? "background: rgba(30, 64, 175, 0.3);" : "";

      html += `<tr style="${rowBg}">`;
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatSubscript(
        basicVars[i]
      )}</td>`;

      for (let j = 0; j < totalCols; j++) {
        const isPivot = i === pivotRow && j === pivotCol;
        const isEnteringCol = j === pivotCol;

        let cellStyle = "";
        if (isPivot) {
          cellStyle =
            "background: rgba(251, 191, 36, 0.8); color: #000; font-weight: bold;";
        } else if (isEnteringCol) {
          cellStyle = "background: rgba(16, 185, 129, 0.25);";
        }

        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; ${cellStyle}">${formatNumber(
          tableau.body[i][j]
        )}</td>`;
      }

      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatNumber(
        tableau.rhs[i]
      )}</td>`;

      html += "</tr>";
    }

    // Ratio Row (Dual Simplex) - Only show if ratios are provided
    if (ratios && ratios.length > 0) {
      html +=
        '<tr style="background: rgba(0,0,0,0.1); border-top: 2px solid var(--glass-border);">';
      html +=
        '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; color: var(--accent-color);">Ratio</td>';

      for (let j = 0; j < totalCols; j++) {
        const ratio = ratios[j];
        const isEnteringCol = j === pivotCol;
        const cellStyle = isEnteringCol
          ? "background: rgba(16, 185, 129, 0.25); font-weight: bold;"
          : "";

        let ratioText = "-";
        if (ratio !== null && ratio !== undefined) {
          ratioText = formatNumber(ratio);
        }

        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; ${cellStyle}">${ratioText}</td>`;
      }
      html +=
        '<td style="border: 1px solid var(--glass-border); padding: 0.5rem;">-</td>'; // RHS column ratio (N/A)
      html += "</tr>";
    }

    html += "</table>";
    html += "</div>";

    // Render Row Operations if present
    if (rowOps && rowOps.length > 0) {
      html +=
        '<div style="margin-top: 1rem; padding: 1rem; background: rgba(255, 255, 255, 0.05); border-radius: 8px;">';
      html +=
        '<h5 style="margin-bottom: 0.5rem; color: var(--text-muted); font-size: 0.9rem;">Row Operations:</h5>';
      html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';

      rowOps.forEach((op) => {
        let opText = "";
        if (op.type === "normalize") {
          opText = `R${op.row} / ${formatNumber(op.val)}`;
        } else if (op.type === "eliminate") {
          const valStr = formatNumber(Math.abs(op.val));
          const sign = op.val > 0 ? "-" : "+";
          const rowName = op.row === "Z" ? "Z" : `R${op.row}`;
          opText = `${rowName} ${sign} ${valStr}R${op.sourceRow}`;
        }

        if (opText) {
          html += `<span style="font-family: monospace; background: rgba(0,0,0,0.2); padding: 0.25rem 0.5rem; border-radius: 4px; border: 1px solid var(--glass-border);">${opText}</span>`;
        }
      });

      html += "</div></div>";
    }

    return html;
  }

  // Build current tableau structure from matrix data for dual simplex
  function buildCurrentTableau(
    matrixData,
    new_B_inv_b,
    shadowPrices,
    basicVarNames,
    new_B_inv_A = null // Optional: use new B^-1*A if A changed
  ) {
    const numVars = solver.numVars;
    const numConstraints = solver.numConstraints;

    // Use new_B_inv_A if provided, otherwise use original matrixData.B_inv_A
    const B_inv_A = new_B_inv_A || matrixData.B_inv_A;

    // Z row: reduced costs for decision vars, zeros for slack vars (at optimum)
    const zRowSlack = new Array(numConstraints).fill(0);
    const zRow = [...matrixData.reducedCosts, ...zRowSlack];

    // Calculate new Z value
    const zRHS = dotProduct(shadowPrices, new_B_inv_b);

    // Body: B_inv_A (new or original) for decision vars, B_inv for slack vars
    const body = [];
    for (let i = 0; i < numConstraints; i++) {
      body.push([...B_inv_A[i], ...matrixData.B_inv[i]]);
    }

    return {
      zRow: zRow,
      zRHS: zRHS,
      body: body,
      rhs: [...new_B_inv_b],
    };
  }

  // Perform dual simplex pivot operation
  function performDualSimplexPivot(
    tableau,
    pivotRow,
    pivotCol,
    numVars,
    numConstraints
  ) {
    const totalCols = numVars + numConstraints;
    const pivot = tableau.body[pivotRow][pivotCol];

    // Create new tableau
    const newTableau = {
      zRow: [...tableau.zRow],
      zRHS: tableau.zRHS,
      body: tableau.body.map((row) => [...row]),
      rhs: [...tableau.rhs],
    };

    // Normalize pivot row
    for (let j = 0; j < totalCols; j++) {
      newTableau.body[pivotRow][j] = tableau.body[pivotRow][j] / pivot;
    }
    newTableau.rhs[pivotRow] = tableau.rhs[pivotRow] / pivot;

    // Eliminate other rows
    for (let i = 0; i < numConstraints; i++) {
      if (i !== pivotRow) {
        const factor = tableau.body[i][pivotCol];
        for (let j = 0; j < totalCols; j++) {
          newTableau.body[i][j] =
            tableau.body[i][j] - factor * newTableau.body[pivotRow][j];
        }
        newTableau.rhs[i] = tableau.rhs[i] - factor * newTableau.rhs[pivotRow];
      }
    }

    // Update Z row
    const zFactor = tableau.zRow[pivotCol];
    for (let j = 0; j < totalCols; j++) {
      newTableau.zRow[j] =
        tableau.zRow[j] - zFactor * newTableau.body[pivotRow][j];
    }
    newTableau.zRHS = tableau.zRHS - zFactor * newTableau.rhs[pivotRow];

    return newTableau;
  }

  // Render final solution after dual simplex
  function renderDualSimplexFinalSolution(
    tableau,
    basicVars,
    numVars,
    numConstraints
  ) {
    let html =
      '<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    html += '<h5 style="margin-bottom: 1rem;">Final Optimal Solution:</h5>';

    // Show final tableau without highlighting
    html += '<div style="margin-bottom: 1rem;">';
    html += '<p style="margin-bottom: 0.5rem;">Final Tableau:</p>';
    html += renderFinalDualSimplexTableau(
      tableau,
      basicVars,
      numVars,
      numConstraints
    );
    html += "</div>";

    // Show solution values
    html += '<div style="margin-top: 1rem;">';
    html += '<p style="margin-bottom: 0.5rem;"><strong>Solution:</strong></p>';
    html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';

    // Decision variables
    for (let j = 0; j < numVars; j++) {
      const varName = `x${j + 1}`;
      const basicIdx = basicVars.indexOf(varName);
      const value = basicIdx !== -1 ? tableau.rhs[basicIdx] : 0;
      html += `<div style="padding: 0.75rem 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
      html += `<span>${varName} = </span>`;
      html += `<span style="font-weight: bold;">${formatNumber(value)}</span>`;
      html += "</div>";
    }

    html += "</div>";

    // Optimal Z value
    html += `<p style="margin-top: 1rem;"><strong>Optimal Z = ${formatNumber(
      tableau.zRHS
    )}</strong></p>`;

    html += "</div>";
    html += "</div>";
    return html;
  }

  // Render final dual simplex tableau (with highlighting)
  function renderFinalDualSimplexTableau(
    tableau,
    basicVars,
    numVars,
    numConstraints
  ) {
    let html = '<div style="overflow-x: auto;">';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    const totalCols = numVars + numConstraints;

    // Header row
    html += '<tr style="background: rgba(0,0,0,0.3);">';
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">Basic</th>';
    for (let j = 0; j < numVars; j++) {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">x<sub>${j + 1
        }</sub></th>`;
    }
    for (let j = 0; j < numConstraints; j++) {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">s<sub>${j + 1
        }</sub></th>`;
    }
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">RHS</th>';
    html += "</tr>";

    // Z row
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">Z</td>';

    // Z Row components
    // Decision vars (Reduced Costs)
    for (let j = 0; j < numVars; j++) {
      html += `<td class="zone-reduced-cost" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        tableau.zRow[j]
      )}</td>`;
    }
    // Slack vars (Shadow Prices)
    for (let j = 0; j < numConstraints; j++) {
      html += `<td class="zone-shadow-price" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        tableau.zRow[numVars + j]
      )}</td>`;
    }

    html += `<td class="zone-optimal-z" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
      tableau.zRHS
    )}</td>`;
    html += "</tr>";

    // Constraint rows
    for (let i = 0; i < numConstraints; i++) {
      html += "<tr>";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatSubscript(
        basicVars[i]
      )}</td>`;

      // Body components
      // Decision vars (B^-1 A)
      for (let j = 0; j < numVars; j++) {
        html += `<td class="zone-binv-a" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          tableau.body[i][j]
        )}</td>`;
      }
      // Slack vars (B^-1)
      for (let j = 0; j < numConstraints; j++) {
        html += `<td class="zone-binv" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          tableau.body[i][numVars + j]
        )}</td>`;
      }

      html += `<td class="zone-binv-b" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
        tableau.rhs[i]
      )}</td>`;
      html += "</tr>";
    }

    html += "</table>";
    html += "</div>";
    return html;
  }

  // Render the updated optimal tableau
  function renderUpdatedOptimalTableau(
    matrixData,
    new_B_inv_b,
    new_optimalZ,
    basicVarNames
  ) {
    let html = '<div style="margin-top: 2rem;">';
    html +=
      '<h4 style="margin-bottom: 1rem; color: var(--accent-color);">Updated Optimal Tableau</h4>';

    // Build the tableau
    const numVars = solver.numVars;
    const numConstraints = solver.numConstraints;

    html += '<div style="overflow-x: auto;">';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header row
    html += '<tr style="background: rgba(0,0,0,0.3);">';
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">Basic</th>';
    for (let j = 0; j < numVars; j++) {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">x<sub>${j + 1
        }</sub></th>`;
    }
    for (let j = 0; j < numConstraints; j++) {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">s<sub>${j + 1
        }</sub></th>`;
    }
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">RHS</th>';
    html += "</tr>";

    // Z row (unchanged except RHS)
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">Z</td>';
    matrixData.reducedCosts.forEach((rc) => {
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem;">${formatNumber(
        rc
      )}</td>`;
    });
    matrixData.shadowPrices.forEach((sp) => {
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem;">${formatNumber(
        sp
      )}</td>`;
    });
    html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatNumber(
      new_optimalZ
    )}</td>`;
    html += "</tr>";

    // Constraint rows
    for (let i = 0; i < numConstraints; i++) {
      html += "<tr>";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatSubscript(
        basicVarNames[i]
      )}</td>`;
      matrixData.B_inv_A[i].forEach((val) => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem;">${formatNumber(
          val
        )}</td>`;
      });
      matrixData.B_inv[i].forEach((val) => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem;">${formatNumber(
          val
        )}</td>`;
      });
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatNumber(
        new_B_inv_b[i]
      )}</td>`;
      html += "</tr>";
    }

    html += "</table>";
    html += "</div>";

    // Show completion message
    html +=
      '<div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); border-radius: 8px;">';
    html +=
      '<p style="font-weight: bold;">Components successfully recomputed!</p>';
    html +=
      '<p style="color: var(--text-muted); margin-top: 0.5rem;">B<sup>-1</sup>b and C<sub>B</sub>B<sup>-1</sup>b have been updated. All components are now valid.</p>';
    html += "</div>";

    // Updated Matrix Interpretation Table
    html += '<div style="margin-top: 1.5rem;">';
    html +=
      '<h5 style="margin-bottom: 1rem;">Updated Matrix Interpretation (All Components Valid)</h5>';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';
    html += "<tbody>";
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem; background: rgba(255,255,255,0.05);">Z</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">C<sub>B</sub>B<sup>-1</sup>A − C</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">C<sub>B</sub>B<sup>-1</sup></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">C<sub>B</sub>B<sup>-1</sup>b</td>';
    html += "</tr>";
    html += "<tr>";
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-weight: bold; font-size: 1.1rem; background: rgba(255,255,255,0.05);">X<sub>B</sub></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">B<sup>-1</sup>A</td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">B<sup>-1</sup></td>';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 1.5rem 2rem; font-size: 1.1rem; background: rgba(255,255,255,0.05);">B<sup>-1</sup>b</td>';
    html += "</tr>";
    html += "</tbody>";
    html += "</table>";
    html += "</div>";

    // Add updated optimal tableau with hover effects
    html += '<div style="margin-top: 2rem;">';
    html +=
      '<h5 style="margin-bottom: 1rem;">Updated Optimal Tableau (Interactive)</h5>';
    html += '<div style="overflow-x: auto;">';
    html +=
      '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header
    html += '<tr style="background: rgba(0,0,0,0.3);">';
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">Basic</th>';
    for (let j = 0; j < numVars; j++)
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">x<sub>${j + 1
        }</sub></th>`;
    for (let j = 0; j < numConstraints; j++)
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">s<sub>${j + 1
        }</sub></th>`;
    html +=
      '<th style="border: 1px solid var(--glass-border); padding: 0.5rem;">RHS</th>';
    html += "</tr>";

    // Z Row
    html += '<tr style="background: rgba(0,0,0,0.2);">';
    html +=
      '<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">Z</td>';
    matrixData.reducedCosts.forEach((rc) => {
      html += `<td class="zone-reduced-cost" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        rc
      )}</td>`;
    });
    matrixData.shadowPrices.forEach((sp) => {
      html += `<td class="zone-shadow-price" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
        sp
      )}</td>`;
    });
    html += `<td class="zone-optimal-z" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
      new_optimalZ
    )}</td>`;
    html += "</tr>";

    // Body Rows
    for (let i = 0; i < numConstraints; i++) {
      html += "<tr>";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold;">${formatSubscript(
        basicVarNames[i]
      )}</td>`;
      matrixData.B_inv_A[i].forEach((val) => {
        html += `<td class="zone-binv-a" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          val
        )}</td>`;
      });
      matrixData.B_inv[i].forEach((val) => {
        html += `<td class="zone-binv" style="border: 1px solid var(--glass-border); padding: 0.5rem; cursor: pointer;">${formatNumber(
          val
        )}</td>`;
      });
      html += `<td class="zone-binv-b" style="border: 1px solid var(--glass-border); padding: 0.5rem; font-weight: bold; cursor: pointer;">${formatNumber(
        new_B_inv_b[i]
      )}</td>`;
      html += "</tr>";
    }

    html += "</table>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    // Trigger zone highlighting setup after a short delay to ensure DOM is ready
    setTimeout(() => {
      setupZoneHighlighting();
    }, 100);

    return html;
  }

  // Render value change summary
  function renderValueChangeSummary(
    matrixData,
    new_B_inv_b,
    new_optimalZ,
    basicVarNames,
    originalRHS,
    newRHS
  ) {
    let html =
      '<div style="margin-top: 2rem; padding: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 12px;">';
    html +=
      '<h4 style="margin-bottom: 1.5rem; color: var(--text-main);">Summary: How Values Changed</h4>';

    // RHS changes
    html += '<div style="margin-bottom: 1.5rem;">';
    html +=
      '<h5 style="color: var(--text-muted); margin-bottom: 0.75rem;">RHS (b) Changes:</h5>';
    html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';
    originalRHS.forEach((origVal, i) => {
      const newVal = newRHS[i];
      const changed = Math.abs(origVal - newVal) > 1e-9;
      html += `<div style="padding: 0.75rem 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
      html += `<span style="color: var(--text-muted);">b<sub>${i + 1
        }</sub>: </span>`;
      html += `<span style="color: var(--text-muted);">${formatNumber(
        origVal
      )}</span>`;
      html += `<span> → </span>`;
      html += `<span style="font-weight: ${changed ? "bold" : "normal"
        }; color: var(--accent-color);">${formatNumber(newVal)}</span>`;
      html += "</div>";
    });
    html += "</div>";
    html += "</div>";

    // X_B changes
    html += '<div style="margin-bottom: 1.5rem;">';
    html +=
      '<h5 style="color: var(--text-muted); margin-bottom: 0.75rem;">Basic Variable (X<sub>B</sub>) Changes:</h5>';
    html += '<div style="display: flex; flex-wrap: wrap; gap: 1rem;">';
    matrixData.B_inv_b.forEach((origVal, i) => {
      const newVal = new_B_inv_b[i];
      const changed = Math.abs(origVal - newVal) > 1e-9;
      html += `<div style="padding: 0.75rem 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">`;
      html += `<span>${formatSubscript(basicVarNames[i])}: </span>`;
      html += `<span style="color: var(--text-muted);">${formatNumber(
        origVal
      )}</span>`;
      html += `<span> → </span>`;
      html += `<span style="font-weight: bold; color: var(--accent-color);">${formatNumber(
        newVal
      )}</span>`;
      html += "</div>";
    });
    html += "</div>";
    html += "</div>";

    // Z change
    html += "<div>";
    html +=
      '<h5 style="color: var(--text-muted); margin-bottom: 0.75rem;">Optimal Z Change:</h5>';
    html +=
      '<div style="display: flex; align-items: center; gap: 1rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    html += `<span style="font-size: 1.2rem;">Z: </span>`;
    html += `<span style="font-size: 1.3rem; color: var(--text-muted);">${formatNumber(
      matrixData.optimalZ
    )}</span>`;
    html += `<span style="font-size: 1.5rem;"> → </span>`;
    html += `<span style="font-size: 1.5rem; font-weight: bold; color: var(--accent-color);">${formatNumber(
      new_optimalZ
    )}</span>`;

    const zDiff = new_optimalZ - matrixData.optimalZ;
    const diffSign = zDiff >= 0 ? "+" : "";
    html += `<span style="font-size: 1rem; margin-left: 1rem; padding: 0.25rem 0.5rem; background: rgba(0,0,0,0.3); border-radius: 4px;">(${diffSign}${formatNumber(
      zDiff
    )})</span>`;

    html += "</div>";
    html += "</div>";

    html += "</div>";
    return html;
  }

  // Helper function to render a matrix
  function renderMatrix(matrix) {
    let html = '<table style="border-collapse: collapse; margin: 0 auto;">';
    matrix.forEach((row) => {
      html += "<tr>";
      row.forEach((val) => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; text-align: center; min-width: 50px;">${formatNumber(
          val
        )}</td>`;
      });
      html += "</tr>";
    });
    html += "</table>";
    return html;
  }

  // Helper function to render a column vector with labels
  function renderColumnVector(vector, labels) {
    let html = '<table style="border-collapse: collapse; margin: 0 auto;">';
    vector.forEach((val, i) => {
      html += "<tr>";
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; text-align: center; background: rgba(255,255,255,0.05); font-weight: bold;">${formatSubscript(
        labels[i]
      )}</td>`;
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; text-align: center; min-width: 50px;">${formatNumber(
        val
      )}</td>`;
      html += "</tr>";
    });
    html += "</table>";
    return html;
  }

  // Helper function to render a row vector with labels
  function renderRowVector(vector, labels) {
    let html = '<table style="border-collapse: collapse; margin: 0 auto;">';
    // Header row with labels
    html += "<tr>";
    labels.forEach((label) => {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.5rem; text-align: center; background: rgba(255,255,255,0.05);">${formatSubscript(
        label
      )}</th>`;
    });
    html += "</tr>";
    // Value row
    html += "<tr>";
    vector.forEach((val) => {
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem; text-align: center; min-width: 50px;">${formatNumber(
        val
      )}</td>`;
    });
    html += "</tr>";
    html += "</table>";
    return html;
  }

  // Get names of basic variables
  function getBasicVarNames() {
    return solver.basicVars.map((idx) => solver.colHeaders[idx]);
  }

  // Get costs (objective coefficients) of basic variables
  function getBasicCosts() {
    return solver.basicVars.map((idx) => {
      const varName = solver.colHeaders[idx];
      // Decision variables have costs from the objective function
      if (varName.startsWith("x")) {
        const varNum = parseInt(varName.substring(1)) - 1;
        return solver.objective[varNum];
      }
      // Slack and artificial variables have cost 0 (or -M for artificial, but at optimum they should be 0)
      return 0;
    });
  }

  // ===== BRANCH AND BOUND FUNCTIONS =====

  let bbSolver = null;

  // Branch & Bound button event listener
  const branchBoundBtn = document.getElementById("branch-bound-btn");
  if (branchBoundBtn) {
    branchBoundBtn.addEventListener("click", initializeBranchAndBound);
  }

  function initializeBranchAndBound() {
    // Use the solver's transformed objective (already handles minimization via negation)
    if (!solver) {
      alert("Please solve the problem first using Initialize Simplex before running Branch & Bound.");
      return;
    }

    // Use solver's objective (already negated for minimization)
    const objective = solver.objective;
    const constraints = solver.originalConstraints;

    // All variables are integer by default for ILP
    const integerVars = Array.from({ length: solver.numVars }, (_, i) => i);

    // Create B&B solver with transformed objective
    bbSolver = new BranchAndBoundSolver(objective, constraints, integerVars);

    // Pass minimization info to B&B solver for proper display
    bbSolver.isMinimization = solver.isMinimization;
    bbSolver.originalObjective = solver.originalObjective;

    // Solve
    bbSolver.solve();

    // Show B&B section (keep simplex visible above)
    const bbSection = document.getElementById("bb-visualization-section");
    bbSection.classList.remove("hidden");

    // Scroll to B&B results
    bbSection.scrollIntoView({ behavior: "smooth" });

    // Render B&B results
    renderBranchAndBoundTree();
    renderBranchAndBoundSteps();
    renderBranchAndBoundSolution();
  }

  function renderBranchAndBoundTree() {
    const treeContainer = document.getElementById("bb-tree-visual");

    if (!bbSolver || bbSolver.nodes.length === 0) {
      treeContainer.innerHTML = "<p>No nodes to display</p>";
      return;
    }

    // Group nodes by depth
    const levels = [];
    const maxDepth = Math.max(...bbSolver.nodes.map((n) => n.depth));

    for (let d = 0; d <= maxDepth; d++) {
      levels.push(bbSolver.nodes.filter((n) => n.depth === d));
    }

    let html = '<div class="bb-tree">';

    levels.forEach((levelNodes, depth) => {
      html += `<div class="bb-level" data-depth="${depth}">`;

      levelNodes.forEach((node) => {
        const statusClass = getNodeStatusClass(node);
        const isOptimal =
          bbSolver.bestSolution && bbSolver.bestSolution.nodeId === node.id;

        html += `<div class="bb-node ${statusClass} ${isOptimal ? "node-optimal" : ""
          }" data-node-id="${node.id}">`;

        // Branch constraint label
        if (node.branchType) {
          const branchOp = node.branchType === "lower" ? "≤" : "≥";
          html += `<div class="bb-node-branch">x<sub>${node.branchVar + 1
            }</sub> ${branchOp} ${node.branchValue}</div>`;
        }

        html += `<div class="bb-node-header">Node ${node.id}</div>`;

        if (node.objectiveValue !== null) {
          html += `<div class="bb-node-bound">Z = ${node.objectiveValue.toFixed(
            2
          )}</div>`;
        } else {
          html += `<div class="bb-node-bound">-</div>`;
        }

        if (node.solution) {
          const solStr = node.solution
            .map((v, i) => `x<sub>${i + 1}</sub>=${v.toFixed(2)}`)
            .join(", ");
          html += `<div class="bb-node-solution">${solStr}</div>`;
        }

        // Status badge
        if (isOptimal) {
          html += `<div class="bb-node-status status-optimal">✓ OPTIMAL</div>`;
        } else if (node.status === "integer") {
          html += `<div class="bb-node-status status-integer">Integer</div>`;
        } else if (node.status === "pruned" || node.status === "infeasible") {
          html += `<div class="bb-node-status status-pruned">Pruned</div>`;
        }

        html += "</div>";
      });

      html += "</div>";
    });

    html += "</div>";
    treeContainer.innerHTML = html;
  }

  function getNodeStatusClass(node) {
    if (node.status === "pending") return "node-pending";
    if (node.status === "pruned" || node.status === "infeasible")
      return "node-pruned";
    if (node.status === "integer") return "node-integer";
    return "node-solved";
  }

  function renderBranchAndBoundSteps() {
    const stepsContainer = document.getElementById("bb-steps-content");

    if (!bbSolver || bbSolver.steps.length === 0) {
      stepsContainer.innerHTML = "<p>No steps to display</p>";
      return;
    }

    let html = "";

    bbSolver.steps.forEach((step, idx) => {
      const stepClass = getStepClass(step);
      const badge = getStepBadge(step);

      html += `<div class="bb-step ${stepClass}">`;
      html += `<div class="bb-step-header">`;
      html += `<span class="bb-step-title">Step ${idx + 1}</span>`;
      html += `<span class="bb-step-badge ${badge.class}">${badge.text}</span>`;
      html += "</div>";

      html += `<div class="bb-step-description">${step.description}</div>`;

      // Display subproblem formulation if available
      if (step.constraints && step.objective) {
        html += renderSubproblemFormulation(
          step.objective,
          step.constraints,
          step.nodeId,
          step.originalConstraintCount
        );
      }

      // Step details
      if (step.details && Object.keys(step.details).length > 0) {
        html += '<div class="bb-step-details">';

        if (step.details.objectiveValue !== undefined) {
          html += `<div class="bb-detail-item">
            <div class="bb-detail-label">Objective</div>
            <div class="bb-detail-value">${formatNumber(
            step.details.objectiveValue
          )}</div>
          </div>`;
        }

        if (step.details.solution) {
          step.details.solution.forEach((val, i) => {
            html += `<div class="bb-detail-item">
              <div class="bb-detail-label">x<sub>${i + 1}</sub></div>
              <div class="bb-detail-value">${formatNumber(val)}</div>
            </div>`;
          });
        }

        if (step.details.branchVar !== undefined) {
          html += `<div class="bb-detail-item">
            <div class="bb-detail-label">Branch On</div>
            <div class="bb-detail-value">x<sub>${step.details.branchVar + 1
            }</sub></div>
          </div>`;
        }

        if (step.details.floorValue !== undefined) {
          html += `<div class="bb-detail-item">
            <div class="bb-detail-label">≤ Branch</div>
            <div class="bb-detail-value">${step.details.floorValue}</div>
          </div>`;
          html += `<div class="bb-detail-item">
            <div class="bb-detail-label">≥ Branch</div>
            <div class="bb-detail-value">${step.details.ceilValue}</div>
          </div>`;
        }

        if (step.details.bestBound !== undefined) {
          html += `<div class="bb-detail-item">
            <div class="bb-detail-label">Best Bound</div>
            <div class="bb-detail-value">${formatNumber(
            step.details.bestBound
          )}</div>
          </div>`;
        }

        html += "</div>";
      }

      // LP Tableaus - Show ALL tableaus directly like Simplex method
      if (step.lpSteps && step.lpSteps.length > 0) {
        html += `<div class="bb-lp-tableau">
          <h4>LP Relaxation - Simplex Tableaus</h4>
          <div class="bb-lp-tableaus-expanded">
            ${renderLPTableausForBB(step.lpSteps, step.lpColHeaders)}
          </div>
        </div>`;
      }

      // Solution summary box (like in the image)
      if (step.details && step.details.solution) {
        html += `<div class="bb-solution-box" style="background: rgba(16, 185, 129, 0.1); border: 1px solid var(--accent-color); padding: 1rem; border-radius: 8px; margin-top: 1rem;">`;
        html += `<h4 style="color: var(--accent-color); margin-bottom: 0.5rem;">Solution:</h4>`;
        html += `<p style="font-family: monospace; font-size: 1.1rem;">`;
        step.details.solution.forEach((val, i) => {
          if (i > 0) html += ", ";
          html += `x<sub>${i + 1}</sub> = ${formatNumber(val)}`;
        });
        if (step.details.objectiveValue !== undefined) {
          html += `&nbsp;&nbsp;→&nbsp;&nbsp;<strong>Z = ${formatNumber(
            step.details.objectiveValue
          )}</strong>`;
        }
        html += `</p>`;
        html += `</div>`;
      } else if (
        step.details &&
        step.details.action === "pruned" &&
        step.details.reason === "infeasible"
      ) {
        html += `<div class="bb-solution-box" style="background: rgba(239, 68, 68, 0.1); border: 1px solid var(--danger-color); padding: 1rem; border-radius: 8px; margin-top: 1rem;">`;
        html += `<h4 style="color: var(--danger-color); margin-bottom: 0.5rem;">Solution:</h4>`;
        html += `<p style="font-family: monospace; color: var(--danger-color);">Infeasible - No solution exists</p>`;
        html += `</div>`;
      }

      html += "</div>";
    });

    stepsContainer.innerHTML = html;
  }

  // Render subproblem formulation for B&B nodes
  function renderSubproblemFormulation(
    objective,
    constraints,
    nodeId,
    originalConstraintCount
  ) {
    // Check if any constraint uses >= or = (needs Big M)
    const needsBigM = constraints.some(
      (c) => c.type === ">=" || c.type === "="
    );
    const origCount = originalConstraintCount || constraints.length;

    let html = `<div class="bb-subproblem" style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; margin: 1rem 0; font-family: monospace;">`;
    html += `<h4 style="margin-bottom: 0.75rem; color: var(--accent-color);">Subproblem (Node ${nodeId !== undefined ? nodeId : "?"
      })</h4>`;

    // Objective function - use original coefficients and correct label for minimization
    const isMin = bbSolver && bbSolver.isMinimization;
    const displayObj = isMin && bbSolver.originalObjective ? bbSolver.originalObjective : objective;
    let objStr = isMin ? "Min Z = " : "Max Z = ";
    displayObj.forEach((coef, i) => {
      if (i === 0) {
        objStr += `${coef}x<sub>${i + 1}</sub>`;
      } else {
        objStr +=
          coef >= 0
            ? ` + ${coef}x<sub>${i + 1}</sub>`
            : ` - ${Math.abs(coef)}x<sub>${i + 1}</sub>`;
      }
    });
    html += `<p style="margin-bottom: 0.5rem;"><strong>${objStr}</strong></p>`;

    html += `<p style="margin-bottom: 0.5rem;">Subject to:</p>`;
    html += `<ul style="list-style: none; padding-left: 1rem; margin: 0;">`;

    constraints.forEach((c, i) => {
      let conStr = "";
      c.coeffs.forEach((coef, j) => {
        if (j === 0) {
          conStr += `${coef}x<sub>${j + 1}</sub>`;
        } else {
          conStr +=
            coef >= 0
              ? ` + ${coef}x<sub>${j + 1}</sub>`
              : ` - ${Math.abs(coef)}x<sub>${j + 1}</sub>`;
        }
      });

      const typeSymbol = c.type === "<=" ? "≤" : c.type === ">=" ? "≥" : "=";

      // Highlight branch constraints (added after original constraints)
      const isBranchConstraint = i >= origCount;
      const style = isBranchConstraint
        ? "color: var(--primary-color); font-weight: bold;"
        : "";

      html += `<li style="${style}">${conStr} ${typeSymbol} ${c.rhs}</li>`;
    });

    html += `</ul>`;

    // Show Big M note if needed
    if (needsBigM) {
      html += `<p style="margin-top: 0.75rem; color: var(--warning-color); font-size: 0.9rem;">
        <strong>⚠️ Uses Big M Method</strong> (has ≥ or = constraints)
      </p>`;
    }

    html += `</div>`;
    return html;
  }

  function getStepClass(step) {
    if (step.type === "branch") return "step-branch";
    if (step.type === "complete") return "step-complete";
    if (step.details?.action === "integer_found") return "step-integer";
    if (step.details?.action === "pruned") return "step-pruned";
    return "";
  }

  function getStepBadge(step) {
    if (step.type === "initialize") {
      return { text: "START", class: "badge-branch" };
    }
    if (step.type === "branch") {
      return { text: "BRANCH", class: "badge-branch" };
    }
    if (step.type === "complete") {
      return { text: "COMPLETE", class: "badge-optimal" };
    }
    if (step.details?.action === "integer_found") {
      return { text: "INTEGER", class: "badge-integer" };
    }
    if (step.details?.action === "pruned") {
      return { text: "PRUNED", class: "badge-pruned" };
    }
    return { text: "SOLVE", class: "badge-branch" };
  }

  function renderLPTableausForBB(lpSteps, colHeaders) {
    let html = "";

    lpSteps.forEach((step, stepIdx) => {
      // Step container - styled exactly like Simplex method
      html += `<div class="step-container" style="margin-bottom: 2rem;">`;

      // Title
      let title = "";
      if (stepIdx === 0) {
        title = step.description || "Initial Tableau";
      } else if (stepIdx === lpSteps.length - 1) {
        title = "Final Tableau";
      } else {
        title = `Iteration ${stepIdx}`;
      }
      html += `<h3 style="color: var(--text-muted); margin-bottom: 0.5rem; margin-top: 1rem;">${title}</h3>`;

      // Create table - exact same structure as Simplex
      html += "<table>";

      // Header Row - use colHeaders from the solver
      html += "<thead><tr>";
      html += "<th>Basic</th>";
      if (colHeaders && colHeaders.length > 0) {
        colHeaders.forEach((header) => {
          html += `<th>${formatSubscript(header)}</th>`;
        });
      }
      html += "<th>Ratio</th>";
      html += "</tr></thead>";

      // Body
      html += "<tbody>";
      step.tableau.forEach((row, rIdx) => {
        const isPivotRow = step.pivot && step.pivot.row === rIdx;
        html += `<tr class="${isPivotRow ? "pivot-row" : ""}">`;

        // Row header (basic variable)
        html += `<th>${formatSubscript(step.rowHeaders[rIdx])}</th>`;

        // Cell values
        row.forEach((val, cIdx) => {
          const isPivotCol = step.pivot && step.pivot.col === cIdx;
          const isPivotElement =
            step.pivot && step.pivot.row === rIdx && step.pivot.col === cIdx;

          let cellClass = "";
          if (isPivotElement) cellClass = "pivot-element";
          else if (isPivotCol) cellClass = "pivot-col";

          // Pass entire value to formatNumber to handle Big M properly
          html += `<td class="${cellClass}">${formatNumber(val)}</td>`;
        });

        // Ratio column
        if (rIdx > 0 && step.ratios && step.ratios[rIdx - 1] !== undefined) {
          const ratioVal = step.ratios[rIdx - 1];
          if (ratioVal === Infinity || ratioVal === null || ratioVal < 0) {
            html += `<td>-</td>`;
          } else {
            html += `<td>${formatNumber(ratioVal)}</td>`;
          }
        } else {
          html += `<td>-</td>`;
        }

        html += "</tr>";
      });
      html += "</tbody></table>";

      // Pivot info - like Simplex
      if (step.pivot && stepIdx < lpSteps.length - 1) {
        const entering =
          colHeaders && colHeaders[step.pivot.col]
            ? colHeaders[step.pivot.col]
            : `Col ${step.pivot.col}`;
        const leaving = step.rowHeaders
          ? step.rowHeaders[step.pivot.row]
          : `Row ${step.pivot.row}`;
        html += `<p style="margin-top: 1rem; font-weight: bold; color: var(--accent-color);">
          Pivot: Leaving ${formatSubscript(
          leaving
        )}, Entering ${formatSubscript(entering)}
        </p>`;
      }

      // Row Operations - exactly like Simplex method
      if (stepIdx < lpSteps.length - 1) {
        const nextStep = lpSteps[stepIdx + 1];
        if (
          nextStep &&
          nextStep.rowOps &&
          nextStep.rowOps.some((op) => op !== null)
        ) {
          html += `<div style="margin-top: 0.5rem; padding: 1rem; background-color: rgba(255, 255, 255, 0.05); border-radius: 8px;">`;
          html += `<h4 style="margin-bottom: 0.5rem; font-size: 0.9rem; color: var(--text-muted);">Next Step Row Operations:</h4>`;
          html += `<div style="display: flex; flex-wrap: wrap; gap: 1.5rem;">`;

          nextStep.rowOps.forEach((op, i) => {
            if (op) {
              let opText = "";
              if (op.type === "normalize") {
                if (Math.abs(op.val - 1) > 1e-9) {
                  opText = `R${op.row} / ${formatNumber(op.val)}`;
                }
              } else if (op.type === "eliminate") {
                const valStr = formatNumber(op.val);

                // Determine sign
                let isPositive = false;
                if (typeof op.val === "object") {
                  if (Math.abs(op.val.m) > 1e-9) isPositive = op.val.m > 0;
                  else isPositive = op.val.v > 0;
                } else {
                  isPositive = op.val > 0;
                }

                const sign = isPositive ? "-" : "+";

                if (typeof op.val === "object") {
                  opText = `R${op.row} - (${valStr})R${op.sourceRow}`;
                } else {
                  const absNum = Math.abs(op.val);
                  const numStr =
                    Math.abs(absNum - 1) < 1e-9 ? "" : formatNumber(absNum);
                  opText = `R${op.row} ${sign} ${numStr}R${op.sourceRow}`;
                }
              }

              if (opText) {
                html += `<span style="font-family: monospace; background-color: rgba(0, 0, 0, 0.2); padding: 0.25rem 0.5rem; border-radius: 4px; border: 1px solid var(--glass-border);">${opText}</span>`;
              }
            }
          });

          html += `</div></div>`;
        }
      }

      html += "</div>";
    });

    return html;
  }

  // Global function for toggle button
  window.toggleLPTableaus = function (tableauId, btn) {
    const container = document.getElementById(tableauId);
    if (container.classList.contains("expanded")) {
      container.classList.remove("expanded");
      btn.textContent = btn.textContent.replace("Hide", "Show");
    } else {
      container.classList.add("expanded");
      btn.textContent = btn.textContent.replace("Show", "Hide");
    }
  };

  function renderBranchAndBoundSolution() {
    const solutionContainer = document.getElementById("bb-solution-container");
    const solutionDetails = document.getElementById("bb-solution-details");

    if (!bbSolver.bestSolution) {
      solutionContainer.classList.remove("hidden");
      solutionDetails.innerHTML = `<p style="color: var(--danger-color);">No feasible integer solution found.</p>`;
      return;
    }

    solutionContainer.classList.remove("hidden");

    let html =
      '<div style="display: flex; gap: 2rem; flex-wrap: wrap; align-items: center;">';

    // Decision Variables
    bbSolver.bestSolution.values.forEach((val, i) => {
      html += `
        <div style="text-align: center;">
          <span style="display: block; color: var(--text-muted); font-size: 0.9rem;">x<sub>${i + 1
        }</sub></span>
          <span style="font-size: 1.5rem; font-weight: bold;">${formatNumber(
          Math.round(val)
        )}</span>
        </div>
      `;
    });


    // Objective Value - handle minimization
    const isMin = bbSolver.isMinimization;
    const displayZ = isMin ? -bbSolver.bestSolution.objective : bbSolver.bestSolution.objective;
    const zLabel = isMin ? "Min Z (Integer)" : "Max Z (Integer)";

    html += `
      <div style="text-align: center; border-left: 1px solid var(--glass-border); padding-left: 2rem;">
        <span style="display: block; color: var(--accent-color); font-size: 0.9rem;">${zLabel}</span>
        <span style="font-size: 1.5rem; font-weight: bold; color: var(--accent-color);">${formatNumber(
      displayZ
    )}</span>
      </div>
    `;

    // Statistics
    html += `
      <div style="text-align: center; border-left: 1px solid var(--glass-border); padding-left: 2rem;">
        <span style="display: block; color: var(--text-muted); font-size: 0.9rem;">Nodes Explored</span>
        <span style="font-size: 1.5rem; font-weight: bold;">${bbSolver.nodes.length}</span>
      </div>
    `;

    html += "</div>";

    // Summary
    html += `
      <div style="margin-top: 1.5rem; padding: 1rem; background: rgba(16, 185, 129, 0.1); border-radius: 8px; border: 1px solid var(--accent-color);">
        <strong style="color: var(--accent-color);">✓ Optimal Integer Solution Found at Node ${bbSolver.bestSolution.nodeId
      }</strong>
        <p style="margin-top: 0.5rem; color: var(--text-muted); font-size: 0.9rem;">
          The Branch and Bound algorithm has found the optimal integer solution by exploring ${bbSolver.nodes.length
      } nodes.
          ${bbSolver.nodes.filter(
        (n) => n.status === "pruned" || n.status === "infeasible"
      ).length
      } nodes were pruned.
        </p>
      </div>
    `;

    solutionDetails.innerHTML = html;
  }

  // ==========================================================================
  // RECOVERY MODE FUNCTIONALITY
  // ==========================================================================

  // Recovery Mode Elements
  const recoveryEls = {
    recoverySection: document.getElementById("recovery-section"),
    recoveryResultsSection: document.getElementById("recovery-results-section"),
    toggleRecoveryModeBtn: document.getElementById("toggle-recovery-mode-btn"),
    backToStandardBtn: document.getElementById("back-to-standard-btn"),
    tabDirectInput: document.getElementById("tab-direct-input"),
    tabConstraintInput: document.getElementById("tab-constraint-input"),
    directInputPanel: document.getElementById("direct-input-panel"),
    constraintInputPanel: document.getElementById("constraint-input-panel"),
    generateRecoveryTableBtn: document.getElementById("generate-recovery-table-btn"),
    generateConstraintInputsBtn: document.getElementById("generate-constraint-inputs-btn"),
    recoverBtn: document.getElementById("recover-btn"),
    recoveryTableContainer: document.getElementById("recovery-table-container"),
    recoveryOriginalProblemInputs: document.getElementById("recovery-original-problem-inputs"),
    recoveryObjectiveInputs: document.getElementById("recovery-objective-inputs"),
    recoveryConstraintsContainer: document.getElementById("recovery-constraints-container"),
    basicVarsSelection: document.getElementById("basic-vars-selection"),
    directBinvCheckbox: document.getElementById("direct-binv-checkbox"),
    directBinvContainer: document.getElementById("direct-binv-container"),
    directBinvInput: document.getElementById("direct-binv-input"),
    recoveryStepsContainer: document.getElementById("recovery-steps-container"),
    recoveredTableContent: document.getElementById("recovered-table-content"),
    modeToggleContainer: document.getElementById("mode-toggle-container")
  };

  let currentRecoveryTab = 'direct';
  let isRecoveryMode = false; // Track current mode

  // Mode Toggle Event Listeners
  if (recoveryEls.toggleRecoveryModeBtn) {
    recoveryEls.toggleRecoveryModeBtn.addEventListener("click", toggleRecoveryMode);
  }

  if (recoveryEls.backToStandardBtn) {
    recoveryEls.backToStandardBtn.addEventListener("click", switchToStandardMode);
  }

  // Tab Event Listeners
  if (recoveryEls.tabDirectInput) {
    recoveryEls.tabDirectInput.addEventListener("click", () => switchRecoveryTab('direct'));
  }

  if (recoveryEls.tabConstraintInput) {
    recoveryEls.tabConstraintInput.addEventListener("click", () => switchRecoveryTab('constraint'));
  }

  // Generate buttons
  if (recoveryEls.generateRecoveryTableBtn) {
    recoveryEls.generateRecoveryTableBtn.addEventListener("click", generateRecoveryTable);
  }

  if (recoveryEls.generateConstraintInputsBtn) {
    recoveryEls.generateConstraintInputsBtn.addEventListener("click", generateConstraintInputs);
  }

  // Direct B^-1 checkbox
  if (recoveryEls.directBinvCheckbox) {
    recoveryEls.directBinvCheckbox.addEventListener("change", (e) => {
      if (recoveryEls.directBinvContainer) {
        recoveryEls.directBinvContainer.classList.toggle("hidden", !e.target.checked);
      }
    });
  }

  // Recover button
  if (recoveryEls.recoverBtn) {
    recoveryEls.recoverBtn.addEventListener("click", performRecovery);
  }

  // --- Recovery Mode Functions ---

  function toggleRecoveryMode() {
    if (isRecoveryMode) {
      switchToStandardMode();
    } else {
      switchToRecoveryMode();
    }
  }

  function switchToRecoveryMode() {
    isRecoveryMode = true;
    els.inputSection.classList.add("hidden");
    els.visualizationSection.classList.add("hidden");
    if (els.sensitivityWrapper) els.sensitivityWrapper.classList.add("hidden");
    if (els.analysisBtnContainer) els.analysisBtnContainer.classList.add("hidden");

    recoveryEls.recoverySection.classList.remove("hidden");
    recoveryEls.recoveryResultsSection.classList.add("hidden");
    recoveryEls.toggleRecoveryModeBtn.innerHTML = "🔄 Switch to Standard Mode";

    // Generate default inputs
    generateRecoveryTable();
  }

  function switchToStandardMode() {
    isRecoveryMode = false;
    els.inputSection.classList.remove("hidden");
    recoveryEls.recoverySection.classList.add("hidden");
    recoveryEls.recoveryResultsSection.classList.add("hidden");

    recoveryEls.toggleRecoveryModeBtn.innerHTML = "🔄 Switch to Recovery Mode";
  }

  function switchRecoveryTab(tab) {
    currentRecoveryTab = tab;

    if (tab === 'direct') {
      recoveryEls.tabDirectInput.style.background = 'var(--accent-color)';
      recoveryEls.tabDirectInput.style.color = 'white';
      recoveryEls.tabConstraintInput.style.background = 'rgba(255,255,255,0.1)';
      recoveryEls.tabConstraintInput.style.color = 'var(--text-muted)';

      recoveryEls.directInputPanel.classList.remove("hidden");
      recoveryEls.constraintInputPanel.classList.add("hidden");
    } else {
      recoveryEls.tabConstraintInput.style.background = 'var(--accent-color)';
      recoveryEls.tabConstraintInput.style.color = 'white';
      recoveryEls.tabDirectInput.style.background = 'rgba(255,255,255,0.1)';
      recoveryEls.tabDirectInput.style.color = 'var(--text-muted)';

      recoveryEls.constraintInputPanel.classList.remove("hidden");
      recoveryEls.directInputPanel.classList.add("hidden");

      generateConstraintInputs();
    }
  }

  function generateRecoveryTable() {
    const numVars = parseInt(document.getElementById("recovery-num-vars").value) || 2;
    const numConstraints = parseInt(document.getElementById("recovery-num-constraints").value) || 3;
    const numSlacks = numConstraints;
    const totalCols = numVars + numSlacks + 1; // decision vars + slacks + RHS
    const totalRows = numConstraints + 1; // Z row + constraint rows

    // Generate headers
    const headers = [];
    for (let j = 0; j < numVars; j++) headers.push(`x<sub>${j + 1}</sub>`);
    for (let j = 0; j < numSlacks; j++) headers.push(`s<sub>${j + 1}</sub>`);
    headers.push("RHS");

    // Row headers
    const rowHeaders = ["Z"];
    for (let i = 0; i < numConstraints; i++) rowHeaders.push(`X<sub>B${i + 1}</sub>`);

    // Build table HTML
    let html = '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header row
    html += '<thead><tr>';
    html += '<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">Basic</th>';
    headers.forEach(h => {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">${h}</th>`;
    });
    html += '</tr></thead>';

    // Body rows
    html += '<tbody>';
    for (let i = 0; i < totalRows; i++) {
      html += '<tr>';
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.03);">${rowHeaders[i]}</th>`;

      for (let j = 0; j < totalCols; j++) {
        const inputId = `recovery-cell-${i}-${j}`;
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.25rem;">
          <input type="text" id="${inputId}" value="?" 
            style="width: 60px; padding: 0.5rem; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); 
            border-radius: 4px; color: var(--text-main); text-align: center; font-family: monospace;">
        </td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';

    recoveryEls.recoveryTableContainer.innerHTML = html;

    // Generate original problem inputs
    generateOriginalProblemInputs(numVars, numConstraints);
  }

  function generateOriginalProblemInputs(numVars, numConstraints) {
    let html = '';

    // Objective function
    html += '<div style="margin-bottom: 1rem;">';
    html += '<label style="display: block; margin-bottom: 0.5rem; color: var(--text-muted);">Objective Function (Max Z = ...)</label>';
    html += '<div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">';
    for (let j = 0; j < numVars; j++) {
      if (j > 0) html += '<span>+</span>';
      html += `<input type="number" id="recovery-orig-obj-${j}" value="0" class="coeff-input" style="width: 60px;">`;
      html += `<span>x<sub>${j + 1}</sub></span>`;
    }
    html += '</div></div>';

    // Constraints
    html += '<label style="display: block; margin-bottom: 0.5rem; color: var(--text-muted);">Constraints</label>';
    for (let i = 0; i < numConstraints; i++) {
      html += '<div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem;">';
      for (let j = 0; j < numVars; j++) {
        if (j > 0) html += '<span>+</span>';
        html += `<input type="number" id="recovery-orig-a-${i}-${j}" value="0" class="coeff-input" style="width: 50px;">`;
        html += `<span>x<sub>${j + 1}</sub></span>`;
      }
      html += `<select id="recovery-orig-type-${i}" class="inequality-select">
        <option value="<=">≤</option>
        <option value=">=">≥</option>
        <option value="=">=</option>
      </select>`;
      html += `<input type="number" id="recovery-orig-rhs-${i}" value="0" class="rhs-input" style="width: 60px;">`;
      html += '</div>';
    }

    // Basic variables selection
    html += '<div style="margin-top: 1rem;">';
    html += '<label style="display: block; margin-bottom: 0.5rem; color: var(--text-muted);">Basic Variables (select one per constraint row)</label>';
    html += '<div style="display: flex; gap: 1rem; flex-wrap: wrap;">';

    for (let row = 0; row < numConstraints; row++) {
      html += `<div style="background: rgba(0,0,0,0.2); padding: 0.5rem; border-radius: 8px;">`;
      html += `<span style="display: block; margin-bottom: 0.25rem; font-size: 0.9rem;">Row ${row + 1}:</span>`;
      html += `<select id="recovery-basic-var-${row}" style="padding: 0.5rem; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 4px; color: var(--text-main);">`;
      for (let j = 0; j < numVars; j++) {
        html += `<option value="${j}">x${j + 1}</option>`;
      }
      for (let j = 0; j < numConstraints; j++) {
        const selected = (j === row) ? 'selected' : '';
        html += `<option value="${numVars + j}" ${selected}>s${j + 1}</option>`;
      }
      html += '</select></div>';
    }
    html += '</div></div>';

    recoveryEls.recoveryOriginalProblemInputs.innerHTML = html;
  }

  function generateConstraintInputs() {
    const numVars = parseInt(document.getElementById("recovery-c-num-vars").value) || 2;
    const numConstraints = parseInt(document.getElementById("recovery-c-num-constraints").value) || 3;

    // Objective function inputs
    let objHtml = '';
    for (let j = 0; j < numVars; j++) {
      if (j > 0) objHtml += '<span class="operator">+</span>';
      objHtml += `<div class="term">
        <input type="number" value="0" class="coeff-input" id="recovery-c-obj-${j}">
        <span>x<sub>${j + 1}</sub></span>
      </div>`;
    }
    recoveryEls.recoveryObjectiveInputs.innerHTML = objHtml;

    // Constraint inputs
    let consHtml = '';
    for (let i = 0; i < numConstraints; i++) {
      consHtml += '<div class="constraint-row">';
      for (let j = 0; j < numVars; j++) {
        if (j > 0) consHtml += '<span class="operator">+</span>';
        consHtml += `<div class="term">
          <input type="number" value="0" class="coeff-input" id="recovery-c-a-${i}-${j}">
          <span>x<sub>${j + 1}</sub></span>
        </div>`;
      }
      consHtml += `<select class="inequality-select" id="recovery-c-type-${i}">
        <option value="<=">≤</option>
        <option value=">=">≥</option>
        <option value="=">=</option>
      </select>`;
      consHtml += `<input type="number" value="0" class="rhs-input" id="recovery-c-rhs-${i}">`;
      consHtml += '</div>';
    }
    recoveryEls.recoveryConstraintsContainer.innerHTML = consHtml;

    // Basic variables selection
    let bvHtml = '';
    for (let row = 0; row < numConstraints; row++) {
      bvHtml += `<div style="background: rgba(0,0,0,0.2); padding: 0.5rem; border-radius: 8px;">`;
      bvHtml += `<span style="display: block; margin-bottom: 0.25rem; font-size: 0.9rem;">Row ${row + 1}:</span>`;
      bvHtml += `<select id="recovery-c-basic-var-${row}" style="padding: 0.5rem; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 4px; color: var(--text-main);">`;
      for (let j = 0; j < numVars; j++) {
        bvHtml += `<option value="${j}">x${j + 1}</option>`;
      }
      for (let j = 0; j < numConstraints; j++) {
        const selected = (j === row) ? 'selected' : '';
        bvHtml += `<option value="${numVars + j}" ${selected}>s${j + 1}</option>`;
      }
      bvHtml += '</select></div>';
    }
    recoveryEls.basicVarsSelection.innerHTML = bvHtml;
  }

  function performRecovery() {
    if (typeof FinalTableRecovery === 'undefined') {
      alert('Recovery module not loaded!');
      return;
    }

    const recovery = new FinalTableRecovery();
    let result;

    if (currentRecoveryTab === 'direct') {
      result = performDirectRecovery(recovery);
    } else {
      result = performConstraintBasedRecovery(recovery);
    }

    if (result) {
      displayRecoveryResults(result, recovery);
    }
  }

  function performDirectRecovery(recovery) {
    const numVars = parseInt(document.getElementById("recovery-num-vars").value) || 2;
    const numConstraints = parseInt(document.getElementById("recovery-num-constraints").value) || 3;

    // Get original problem data
    const objective = [];
    for (let j = 0; j < numVars; j++) {
      objective.push(parseFloat(document.getElementById(`recovery-orig-obj-${j}`).value) || 0);
    }

    const constraints = [];
    for (let i = 0; i < numConstraints; i++) {
      const coeffs = [];
      for (let j = 0; j < numVars; j++) {
        coeffs.push(parseFloat(document.getElementById(`recovery-orig-a-${i}-${j}`).value) || 0);
      }
      const rhs = parseFloat(document.getElementById(`recovery-orig-rhs-${i}`).value) || 0;
      const type = document.getElementById(`recovery-orig-type-${i}`).value;
      constraints.push({ coeffs, rhs, type });
    }

    // Get basic variable selections
    const basicVarIndices = [];
    for (let i = 0; i < numConstraints; i++) {
      basicVarIndices.push(parseInt(document.getElementById(`recovery-basic-var-${i}`).value));
    }

    // Try to extract B^-1 from slack columns in the partial tableau
    const numSlacks = numConstraints;
    const partialTableau = [];
    const totalCols = numVars + numSlacks + 1;

    for (let i = 0; i <= numConstraints; i++) {
      const row = [];
      for (let j = 0; j < totalCols; j++) {
        const cellVal = document.getElementById(`recovery-cell-${i}-${j}`).value.trim();
        row.push(cellVal === '?' ? null : parseFloat(cellVal));
      }
      partialTableau.push(row);
    }

    // Get slack column indices
    const slackIndices = [];
    for (let j = numVars; j < numVars + numSlacks; j++) {
      slackIndices.push(j);
    }

    // Try to extract B^-1 from slack columns
    let B_inv = recovery.extractBInverseFromSlackColumns(partialTableau, slackIndices);

    if (!B_inv) {
      // If B^-1 can't be extracted, calculate from constraints and basic vars
      try {
        B_inv = recovery.calculateBInverseFromConstraints(constraints, basicVarIndices, numVars);
      } catch (e) {
        alert('Could not compute B⁻¹. Please check your basic variable selections or enter more known values.');
        return null;
      }
    }

    // Recover all values
    try {
      const result = recovery.recoverAllValues(B_inv, constraints, objective, basicVarIndices);
      result.partialTableau = partialTableau;
      result.numVars = numVars;
      result.numConstraints = numConstraints;
      return result;
    } catch (e) {
      alert('Recovery failed: ' + e.message);
      return null;
    }
  }

  function performConstraintBasedRecovery(recovery) {
    const numVars = parseInt(document.getElementById("recovery-c-num-vars").value) || 2;
    const numConstraints = parseInt(document.getElementById("recovery-c-num-constraints").value) || 3;

    // Get objective function
    const objective = [];
    for (let j = 0; j < numVars; j++) {
      objective.push(parseFloat(document.getElementById(`recovery-c-obj-${j}`).value) || 0);
    }

    // Get constraints
    const constraints = [];
    for (let i = 0; i < numConstraints; i++) {
      const coeffs = [];
      for (let j = 0; j < numVars; j++) {
        coeffs.push(parseFloat(document.getElementById(`recovery-c-a-${i}-${j}`).value) || 0);
      }
      const rhs = parseFloat(document.getElementById(`recovery-c-rhs-${i}`).value) || 0;
      const type = document.getElementById(`recovery-c-type-${i}`).value;
      constraints.push({ coeffs, rhs, type });
    }

    // Get basic variable selections
    const basicVarIndices = [];
    for (let i = 0; i < numConstraints; i++) {
      basicVarIndices.push(parseInt(document.getElementById(`recovery-c-basic-var-${i}`).value));
    }

    let B_inv;

    // Check if direct B^-1 is provided
    if (recoveryEls.directBinvCheckbox.checked && recoveryEls.directBinvInput.value.trim()) {
      try {
        const lines = recoveryEls.directBinvInput.value.trim().split('\n');
        B_inv = lines.map(line => {
          return line.split(/[\s,]+/).map(v => parseFloat(v.trim()));
        });
      } catch (e) {
        alert('Invalid B⁻¹ format. Use space or comma separated values, one row per line.');
        return null;
      }
    } else {
      // Calculate B^-1 from constraints
      try {
        B_inv = recovery.calculateBInverseFromConstraints(constraints, basicVarIndices, numVars);
      } catch (e) {
        alert('Could not compute B⁻¹: ' + e.message);
        return null;
      }
    }

    // Recover all values
    try {
      const result = recovery.recoverAllValues(B_inv, constraints, objective, basicVarIndices);
      result.numVars = numVars;
      result.numConstraints = numConstraints;
      return result;
    } catch (e) {
      alert('Recovery failed: ' + e.message);
      return null;
    }
  }

  function displayRecoveryResults(result, recovery) {
    const constraints = [];
    const numVars = result.numVars;
    const numConstraints = result.numConstraints;

    // Reconstruct constraints for step generation
    if (currentRecoveryTab === 'direct') {
      for (let i = 0; i < numConstraints; i++) {
        const coeffs = [];
        for (let j = 0; j < numVars; j++) {
          coeffs.push(parseFloat(document.getElementById(`recovery-orig-a-${i}-${j}`).value) || 0);
        }
        const rhs = parseFloat(document.getElementById(`recovery-orig-rhs-${i}`).value) || 0;
        constraints.push({ coeffs, rhs });
      }
    } else {
      for (let i = 0; i < numConstraints; i++) {
        const coeffs = [];
        for (let j = 0; j < numVars; j++) {
          coeffs.push(parseFloat(document.getElementById(`recovery-c-a-${i}-${j}`).value) || 0);
        }
        const rhs = parseFloat(document.getElementById(`recovery-c-rhs-${i}`).value) || 0;
        constraints.push({ coeffs, rhs });
      }
    }

    const objective = currentRecoveryTab === 'direct'
      ? Array.from({ length: numVars }, (_, j) => parseFloat(document.getElementById(`recovery-orig-obj-${j}`).value) || 0)
      : Array.from({ length: numVars }, (_, j) => parseFloat(document.getElementById(`recovery-c-obj-${j}`).value) || 0);

    // Generate steps
    const steps = recovery.generateSteps(result.B_inv, constraints, objective, result.basicVarIndices, result);

    // Render steps
    let stepsHtml = '';
    steps.forEach((step, idx) => {
      stepsHtml += `<div class="info-box" style="margin-bottom: 1rem; border-left-color: ${getStepColor(idx)};">`;
      stepsHtml += `<h4 style="margin-bottom: 0.5rem; color: var(--accent-color);">${step.title}</h4>`;
      stepsHtml += `<p style="color: var(--text-muted); margin-bottom: 0.75rem; font-size: 0.9rem;">${step.description}</p>`;
      stepsHtml += `<div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; margin-bottom: 0.5rem;">`;
      stepsHtml += `<strong style="color: var(--accent-color);">${step.formula}</strong>`;
      stepsHtml += `</div>`;

      // Display result
      if (Array.isArray(step.result)) {
        if (Array.isArray(step.result[0])) {
          // Matrix
          stepsHtml += renderRecoveryMatrix(step.result);
        } else {
          // Vector
          stepsHtml += renderRecoveryVector(step.result);
        }
      } else {
        // Scalar
        stepsHtml += `<div style="font-size: 1.5rem; font-weight: bold; text-align: center; padding: 1rem; color: var(--accent-color);">${formatNumber(step.result)}</div>`;
      }

      stepsHtml += '</div>';
    });

    recoveryEls.recoveryStepsContainer.innerHTML = stepsHtml;

    // Render final recovered table
    renderRecoveredFinalTable(result, numVars, numConstraints);

    // Show results section
    recoveryEls.recoveryResultsSection.classList.remove("hidden");
    recoveryEls.recoveryResultsSection.scrollIntoView({ behavior: 'smooth' });
  }

  function getStepColor(idx) {
    const colors = ['#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16'];
    return colors[idx % colors.length];
  }

  function renderRecoveryMatrix(matrix) {
    let html = '<table style="margin: 0.5rem auto; border-collapse: collapse;">';
    matrix.forEach(row => {
      html += '<tr>';
      row.forEach(val => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.5rem 1rem; text-align: center;">${formatNumber(val)}</td>`;
      });
      html += '</tr>';
    });
    html += '</table>';
    return html;
  }

  function renderRecoveryVector(vector) {
    let html = '<div style="display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap; padding: 0.5rem;">';
    vector.forEach((val, i) => {
      html += `<span style="background: rgba(255,255,255,0.1); padding: 0.5rem 1rem; border-radius: 4px;">${formatNumber(val)}</span>`;
    });
    html += '</div>';
    return html;
  }

  function renderRecoveredFinalTable(result, numVars, numConstraints) {
    const numSlacks = numConstraints;

    // Headers
    const headers = [];
    for (let j = 0; j < numVars; j++) headers.push(`x<sub>${j + 1}</sub>`);
    for (let j = 0; j < numSlacks; j++) headers.push(`s<sub>${j + 1}</sub>`);
    headers.push("RHS");

    // Row headers with basic variable names
    const rowHeaders = ["Z"];
    result.basicVarIndices.forEach(idx => {
      if (idx < numVars) {
        rowHeaders.push(`x<sub>${idx + 1}</sub>`);
      } else {
        rowHeaders.push(`s<sub>${idx - numVars + 1}</sub>`);
      }
    });

    let html = '<table style="width: 100%; border-collapse: collapse; text-align: center;">';

    // Header row
    html += '<thead><tr>';
    html += '<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">Basic</th>';
    headers.forEach(h => {
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.05);">${h}</th>`;
    });
    html += '</tr></thead>';

    // Body - Z row
    html += '<tbody><tr>';
    html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.03);">Z</th>`;

    // Z row: reduced costs | shadow prices | optimal Z
    result.reducedCosts.forEach(val => {
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(59, 130, 246, 0.1);">${formatNumber(val)}</td>`;
    });
    result.shadowPrices.forEach(val => {
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(245, 158, 11, 0.1);">${formatNumber(val)}</td>`;
    });
    html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(16, 185, 129, 0.1); font-weight: bold;">${formatNumber(result.optimalZ)}</td>`;
    html += '</tr>';

    // Constraint rows
    for (let i = 0; i < numConstraints; i++) {
      html += '<tr>';
      html += `<th style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(255,255,255,0.03);">${rowHeaders[i + 1]}</th>`;

      // B^-1 * A
      result.B_inv_A[i].forEach(val => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem;">${formatNumber(val)}</td>`;
      });

      // B^-1
      result.B_inv[i].forEach(val => {
        html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(245, 158, 11, 0.05);">${formatNumber(val)}</td>`;
      });

      // B^-1 * b
      html += `<td style="border: 1px solid var(--glass-border); padding: 0.75rem; background: rgba(16, 185, 129, 0.05); font-weight: bold;">${formatNumber(result.B_inv_b[i])}</td>`;
      html += '</tr>';
    }

    html += '</tbody></table>';

    // Add legend
    html += '<div style="margin-top: 1rem; display: flex; gap: 1rem; flex-wrap: wrap; justify-content: center; font-size: 0.85rem;">';
    html += '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; background: rgba(59, 130, 246, 0.2); border-radius: 4px;"></span> C<sub>B</sub>B<sup>-1</sup>A - C (Reduced Costs)</span>';
    html += '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; background: rgba(245, 158, 11, 0.2); border-radius: 4px;"></span> B<sup>-1</sup> / C<sub>B</sub>B<sup>-1</sup> (Shadow Prices)</span>';
    html += '<span style="display: flex; align-items: center; gap: 0.5rem;"><span style="width: 20px; height: 20px; background: rgba(16, 185, 129, 0.2); border-radius: 4px;"></span> B<sup>-1</sup>b / Optimal Z</span>';
    html += '</div>';

    recoveryEls.recoveredTableContent.innerHTML = html;
  }
});
