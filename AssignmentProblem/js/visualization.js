// ============================================
// VISUALIZATION FUNCTIONS FOR ASSIGNMENT PROBLEM
// ============================================

/**
 * Display a matrix as an HTML table
 */
function displayMatrix(matrix, options = {}) {
  const {
    title = "",
    highlight = null,
    coveredRows = null,
    coveredCols = null,
    assignment = null,
    showOriginal = false,
    originalMatrix = null,
    dummyRows = [],
    dummyCols = [],
    minCell = null,
    rowMins = null,
    colMins = null,
  } = options;

  const rows = matrix.length;
  const cols = matrix[0] ? matrix[0].length : 0;
  const useFraction = getDisplayMode() === "fraction";

  let html = "";

  if (title) {
    html += `<h4>${title}</h4>`;
  }

  html += '<div class="table-wrapper"><table class="assignment-table">';

  // Header row
  html += "<thead><tr><th></th>";
  for (let j = 0; j < cols; j++) {
    const isDummy = dummyCols.includes(j);
    const isCovered = coveredCols && coveredCols[j];
    let headerClass = "col-header";
    if (isCovered) headerClass += " covered";
    if (isDummy) headerClass += " dummy";

    html += `<th class="${headerClass}">Task ${j + 1}${isDummy ? " (D)" : ""}${
      isCovered ? " ━" : ""
    }</th>`;
  }

  if (rowMins) {
    html += '<th class="reduction-header">Row Min</th>';
  }

  html += "</tr></thead><tbody>";

  // Data rows
  for (let i = 0; i < rows; i++) {
    const isDummyRow = dummyRows.includes(i);
    const isRowCovered = coveredRows && coveredRows[i];

    html += "<tr>";

    // Row header
    let rowHeaderClass = "row-header";
    if (isRowCovered) rowHeaderClass += " covered";
    if (isDummyRow) rowHeaderClass += " dummy";

    html += `<th class="${rowHeaderClass}">Worker ${i + 1}${
      isDummyRow ? " (D)" : ""
    }${isRowCovered ? " ┃" : ""}</th>`;

    // Cells
    for (let j = 0; j < cols; j++) {
      let cellClass = "";
      let cellValue = matrix[i][j];

      // Determine cell highlighting
      const isZero = cellValue === 0;
      const isAssigned =
        assignment && assignment.some((a) => a.row === i && a.col === j);
      const isRowCov = coveredRows && coveredRows[i];
      const isColCov = coveredCols && coveredCols[j];
      const isMinCell = minCell && minCell.row === i && minCell.col === j;
      const isProhibited = isInfinity(cellValue);

      if (isProhibited) {
        cellClass = "cell-prohibited";
      } else if (isAssigned) {
        cellClass = "cell-assigned";
      } else if (isMinCell) {
        cellClass = "cell-min-uncovered";
      } else if (isZero) {
        cellClass = "cell-zero";
      } else if (isRowCov && isColCov) {
        cellClass = "cell-covered-both";
      } else if (isRowCov) {
        cellClass = "cell-covered-row";
      } else if (isColCov) {
        cellClass = "cell-covered-col";
      }

      // Format value
      let displayValue = formatValue(cellValue, useFraction);

      // Show original value if requested
      let originalValue = "";
      if (showOriginal && originalMatrix && !isProhibited) {
        if (i < originalMatrix.length && j < originalMatrix[0].length) {
          const origVal = originalMatrix[i][j];
          if (origVal !== cellValue && !isInfinity(origVal)) {
            originalValue = `<div class="original-value">(${formatValue(
              origVal,
              useFraction
            )})</div>`;
          }
        }
      }

      html += `<td class="${cellClass}">
        <div class="cell-value">${displayValue}</div>
        ${originalValue}
      </td>`;
    }

    // Row minimum column
    if (rowMins) {
      html += `<td class="reduction-cell">${formatValue(
        rowMins[i],
        useFraction
      )}</td>`;
    }

    html += "</tr>";
  }

  // Column minimums row
  if (colMins) {
    html += '<tr><th class="reduction-header">Col Min</th>';
    for (let j = 0; j < cols; j++) {
      html += `<td class="reduction-cell">${formatValue(
        colMins[j],
        useFraction
      )}</td>`;
    }
    if (rowMins) {
      html += "<td></td>";
    }
    html += "</tr>";
  }

  html += "</tbody></table></div>";

  return html;
}

/**
 * Display a single step
 */
function displayStep(step, stepIndex) {
  const stepTypeClass = step.type || "default";

  let html = `<div class="step-container ${stepTypeClass}">`;

  // Step header
  html += '<div class="step-header">';
  html += `<div><span class="step-number">${stepIndex}</span><span class="step-title">${step.title}</span></div>`;

  if (step.type === "covering" || step.type === "optimization") {
    const lineCount = step.lineCount || 0;
    html += `<span class="iteration-badge">${lineCount} lines</span>`;
  }

  html += "</div>";

  // Step description
  html += `<div class="step-description"><p>${step.description}</p></div>`;

  // Matrix display
  const matrixOptions = {
    title: "",
    highlight: step.highlight,
    coveredRows: step.coveredRows || null,
    coveredCols: step.coveredCols || null,
    assignment: step.assignment || null,
    showOriginal: step.type === "assignment" || step.type === "final",
    originalMatrix: step.originalMatrix || null,
    dummyRows: step.dummyRows || [],
    dummyCols: step.dummyCols || [],
    minCell: step.minCell || null,
    rowMins: step.rowMins || null,
    colMins: step.colMins || null,
  };

  html += displayMatrix(step.matrix, matrixOptions);

  // Legend for covering steps
  if (step.type === "covering" || step.type === "optimization") {
    html += displayCoveringLegend();
  }

  html += "</div>";

  return html;
}

/**
 * Display covering legend
 */
function displayCoveringLegend() {
  return `
    <div class="legend">
      <div class="legend-item">
        <div class="legend-color zero"></div>
        <span>Zero</span>
      </div>
      <div class="legend-item">
        <div class="legend-color covered-row"></div>
        <span>Row Covered</span>
      </div>
      <div class="legend-item">
        <div class="legend-color covered-col"></div>
        <span>Column Covered</span>
      </div>
      <div class="legend-item">
        <div class="legend-color covered-both"></div>
        <span>Both Covered</span>
      </div>
    </div>
  `;
}

/**
 * Display all steps
 */
function displayAllSteps(steps, container) {
  let html = "";

  for (let i = 0; i < steps.length; i++) {
    html += displayStep(steps[i], i + 1);
  }

  container.innerHTML = html;
}

/**
 * Display final solution
 */
function displayFinalSolution(result, originalMatrix, container) {
  const useFraction = getDisplayMode() === "fraction";

  let html = '<div class="info-box success">';
  html +=
    '<h3>🎉 Optimal Solution Found <span class="method-badge optimal">Optimal</span></h3>';

  // Problem type indicator
  const problemType = result.isMaximization ? "Maximization" : "Minimization";
  const costLabel = result.isMaximization ? "Maximum Profit" : "Minimum Cost";

  html += `<p><strong>Problem Type:</strong> ${problemType}</p>`;

  if (result.wasBalanced) {
    html +=
      "<p><strong>Note:</strong> Problem was unbalanced and required dummy worker(s) or task(s).</p>";
  }

  html += "</div>";

  // Total cost/profit
  html += `<div class="cost-display">${costLabel}: ${formatValue(
    result.totalCost,
    useFraction
  )}</div>`;

  // Assignment list
  html += "<h4>Optimal Assignments</h4>";
  html += '<div class="assignment-list">';

  for (const { row, col } of result.assignment) {
    const cost = originalMatrix[row][col];
    html += `
      <div class="assignment-item">
        <span class="assignment-route">Worker ${row + 1} → Task ${
      col + 1
    }</span>
        <span class="assignment-cost">${formatValue(cost, useFraction)}</span>
      </div>
    `;
  }

  html += "</div>";

  // Final matrix with assignments highlighted
  html += "<h4>Final Assignment Matrix</h4>";
  html += displayMatrix(originalMatrix, {
    assignment: result.assignment,
    dummyRows: result.dummyRows || [],
    dummyCols: result.dummyCols || [],
  });

  // Assignment legend
  html += `
    <div class="legend">
      <div class="legend-item">
        <div class="legend-color assigned"></div>
        <span>Assigned Cell</span>
      </div>
    </div>
  `;

  // Summary statistics
  html += '<div class="info-box">';
  html += "<h4>📊 Solution Summary</h4>";
  html += `<p><strong>Total Assignments:</strong> ${result.assignment.length}</p>`;
  html += `<p><strong>Iterations:</strong> ${result.iterations}</p>`;
  html += `<p><strong>${costLabel}:</strong> ${formatValue(
    result.totalCost,
    useFraction
  )}</p>`;
  html += "</div>";

  container.innerHTML = html;
}

/**
 * Display problem setup
 */
function displayProblemSetup(matrix, isMaximization, container) {
  const useFraction = getDisplayMode() === "fraction";
  const n = matrix.length;
  const m = matrix[0].length;

  let html = '<div class="info-box">';
  html += "<h3>📋 Problem Analysis</h3>";
  html += `<p><strong>Matrix Size:</strong> ${n} × ${m}</p>`;
  html += `<p><strong>Problem Type:</strong> ${
    isMaximization ? "Maximization (Max Profit)" : "Minimization (Min Cost)"
  }</p>`;

  if (n !== m) {
    html += `<p><strong>Status:</strong> <span style="color: var(--warning-color);">Unbalanced problem (will add dummy ${
      n < m ? "worker(s)" : "task(s)"
    })</span></p>`;
  } else {
    html += `<p><strong>Status:</strong> <span style="color: var(--accent-color);">Balanced square matrix</span></p>`;
  }

  // Check for prohibited assignments
  let prohibitedCount = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      if (isInfinity(matrix[i][j])) {
        prohibitedCount++;
      }
    }
  }

  if (prohibitedCount > 0) {
    html += `<p><strong>Prohibited Assignments:</strong> ${prohibitedCount}</p>`;
  }

  html += "</div>";

  // Display original matrix
  html += "<h4>Original Cost Matrix</h4>";
  html += displayMatrix(matrix, { title: "" });

  container.innerHTML = html;
}
