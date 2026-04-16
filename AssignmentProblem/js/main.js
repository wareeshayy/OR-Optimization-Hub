// ============================================
// MAIN APPLICATION CONTROLLER
// ============================================

// Global state
let currentProblem = {
  matrix: [],
  originalMatrix: [],
  isMaximization: false,
  prohibitedCells: new Set(),
};

let currentResult = null;

// DOM Elements
let sizeInput,
  rowsInput,
  colsInput,
  matrixContainer,
  solveBtn,
  generateBtn,
  clearBtn,
  toggleFormatBtn,
  newProblemBtn,
  unbalancedCheck,
  unbalancedInputs,
  inputSection,
  visualizationSection,
  problemSetupContainer,
  stepsContainer,
  finalSolutionContainer;

// Initialize when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

function initializeApp() {
  // Get DOM elements
  sizeInput = document.getElementById("size-input");
  rowsInput = document.getElementById("rows-input");
  colsInput = document.getElementById("cols-input");
  matrixContainer = document.getElementById("matrix-container");
  solveBtn = document.getElementById("solve-btn");
  generateBtn = document.getElementById("generate-btn");
  clearBtn = document.getElementById("clear-btn");
  toggleFormatBtn = document.getElementById("toggle-format-btn");
  newProblemBtn = document.getElementById("new-problem-btn");
  unbalancedCheck = document.getElementById("unbalanced-check");
  unbalancedInputs = document.getElementById("unbalanced-inputs");
  inputSection = document.getElementById("input-section");
  visualizationSection = document.getElementById("visualization-section");
  problemSetupContainer = document.getElementById("problem-setup-container");
  stepsContainer = document.getElementById("steps-container");
  finalSolutionContainer = document.getElementById("final-solution-container");

  // Event listeners
  sizeInput.addEventListener("change", updateMatrixInputs);
  rowsInput.addEventListener("change", updateMatrixInputs);
  colsInput.addEventListener("change", updateMatrixInputs);
  unbalancedCheck.addEventListener("change", toggleUnbalancedMode);
  solveBtn.addEventListener("click", solveProblem);
  generateBtn.addEventListener("click", generateRandomProblemUI);
  clearBtn.addEventListener("click", clearInputs);
  toggleFormatBtn.addEventListener("click", toggleFormat);
  newProblemBtn.addEventListener("click", goToNewProblem);

  // Initialize with default problem
  updateMatrixInputs();
  loadDefaultProblem();
}

function goToNewProblem() {
  visualizationSection.classList.add("hidden");
  inputSection.scrollIntoView({ behavior: "smooth" });
}

function toggleUnbalancedMode() {
  if (unbalancedCheck.checked) {
    unbalancedInputs.classList.remove("hidden");
    sizeInput.parentElement.parentElement.style.display = "none";
  } else {
    unbalancedInputs.classList.add("hidden");
    sizeInput.parentElement.parentElement.style.display = "";
  }
  updateMatrixInputs();
}

function updateMatrixInputs() {
  let rows, cols;

  if (unbalancedCheck.checked) {
    rows = parseInt(rowsInput.value) || 4;
    cols = parseInt(colsInput.value) || 5;
  } else {
    const size = parseInt(sizeInput.value) || 4;
    rows = cols = size;
  }

  // Bounds checking
  rows = Math.max(2, Math.min(10, rows));
  cols = Math.max(2, Math.min(10, cols));

  if (unbalancedCheck.checked) {
    rowsInput.value = rows;
    colsInput.value = cols;
  } else {
    sizeInput.value = rows;
  }

  buildMatrixInputs(rows, cols);
}

function buildMatrixInputs(rows, cols) {
  currentProblem.prohibitedCells.clear();

  let html = '<div class="matrix-container"><div class="matrix-grid">';

  // Header row with task labels
  html += '<div class="matrix-row">';
  html += '<div class="matrix-label"></div>';
  for (let j = 0; j < cols; j++) {
    html += `<div class="matrix-header">Task ${j + 1}</div>`;
  }
  html += "</div>";

  // Cost matrix rows
  for (let i = 0; i < rows; i++) {
    html += '<div class="matrix-row">';
    html += `<div class="matrix-label">Worker ${i + 1}</div>`;

    for (let j = 0; j < cols; j++) {
      html += `<div class="matrix-cell">
        <input type="number" min="0" value="0" 
               data-row="${i}" data-col="${j}" 
               onclick="toggleProhibited(this, event)"
               title="Click to toggle prohibited, or enter a value" />
      </div>`;
    }

    html += "</div>";
  }

  html += "</div></div>";

  matrixContainer.innerHTML = html;
}

function toggleProhibited(input, event) {
  // Only toggle if it's a right-click or ctrl+click
  if (event.ctrlKey || event.button === 2) {
    event.preventDefault();
    const row = parseInt(input.dataset.row);
    const col = parseInt(input.dataset.col);
    const key = `${row},${col}`;

    if (currentProblem.prohibitedCells.has(key)) {
      currentProblem.prohibitedCells.delete(key);
      input.classList.remove("prohibited");
      input.value = 0;
    } else {
      currentProblem.prohibitedCells.add(key);
      input.classList.add("prohibited");
      input.value = "∞";
    }
  }
}

// Prevent context menu on matrix cells
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".matrix-cell input")) {
    e.preventDefault();
    const input = e.target;
    const row = parseInt(input.dataset.row);
    const col = parseInt(input.dataset.col);
    const key = `${row},${col}`;

    if (currentProblem.prohibitedCells.has(key)) {
      currentProblem.prohibitedCells.delete(key);
      input.classList.remove("prohibited");
      input.value = 0;
    } else {
      currentProblem.prohibitedCells.add(key);
      input.classList.add("prohibited");
      input.value = "∞";
    }
  }
});

function readMatrixFromInputs() {
  const inputs = matrixContainer.querySelectorAll("input[data-row]");
  const matrix = [];

  let maxRow = 0,
    maxCol = 0;
  inputs.forEach((input) => {
    const row = parseInt(input.dataset.row);
    const col = parseInt(input.dataset.col);
    maxRow = Math.max(maxRow, row);
    maxCol = Math.max(maxCol, col);
  });

  // Initialize matrix
  for (let i = 0; i <= maxRow; i++) {
    matrix.push(Array(maxCol + 1).fill(0));
  }

  // Fill matrix
  inputs.forEach((input) => {
    const row = parseInt(input.dataset.row);
    const col = parseInt(input.dataset.col);
    const key = `${row},${col}`;

    if (currentProblem.prohibitedCells.has(key)) {
      matrix[row][col] = INFINITY_VALUE;
    } else {
      matrix[row][col] = parseFloat(input.value) || 0;
    }
  });

  return matrix;
}

function getProblemType() {
  const radios = document.getElementsByName("problem-type");
  for (const radio of radios) {
    if (radio.checked) {
      return radio.value === "max";
    }
  }
  return false;
}

function solveProblem() {
  // Read problem
  const matrix = readMatrixFromInputs();
  const isMaximization = getProblemType();

  // Validate
  const errors = validateMatrix(matrix);
  if (errors.length > 0) {
    alert("Validation Errors:\n" + errors.join("\n"));
    return;
  }

  // Check for all zeros
  const allZeros = matrix
    .flat()
    .filter((v) => !isInfinity(v))
    .every((v) => v === 0);
  if (allZeros) {
    alert("Please enter valid cost/profit values (cannot all be zero)");
    return;
  }

  // Store problem
  currentProblem.matrix = deepCopy(matrix);
  currentProblem.originalMatrix = deepCopy(matrix);
  currentProblem.isMaximization = isMaximization;

  // Solve
  currentResult = solveAssignmentProblem(matrix, isMaximization);

  if (currentResult.error) {
    alert("Error: " + currentResult.error);
    return;
  }

  // Display results
  displayResults();
}

function displayResults() {
  // Show visualization section
  visualizationSection.classList.remove("hidden");

  // Scroll to visualization
  visualizationSection.scrollIntoView({ behavior: "smooth" });

  // Display problem setup
  displayProblemSetup(
    currentProblem.originalMatrix,
    currentProblem.isMaximization,
    problemSetupContainer
  );

  // Display steps
  displayAllSteps(currentResult.steps, stepsContainer);

  // Display final solution
  displayFinalSolution(
    currentResult,
    currentProblem.originalMatrix,
    finalSolutionContainer
  );
}

function generateRandomProblemUI() {
  let rows, cols;

  if (unbalancedCheck.checked) {
    rows = parseInt(rowsInput.value) || 4;
    cols = parseInt(colsInput.value) || 5;
  } else {
    const size = parseInt(sizeInput.value) || 4;
    rows = cols = size;
  }

  const isMaximization = getProblemType();
  const maxCost = isMaximization ? 100 : 50;

  // Clear prohibited cells
  currentProblem.prohibitedCells.clear();

  // Generate random values
  const inputs = matrixContainer.querySelectorAll("input[data-row]");
  inputs.forEach((input) => {
    input.classList.remove("prohibited");
    input.value = Math.floor(Math.random() * maxCost) + 1;
  });
}

function loadDefaultProblem() {
  // Default 4x4 balanced problem
  const defaultMatrix = [
    [82, 83, 69, 92],
    [77, 37, 49, 92],
    [11, 69, 5, 86],
    [8, 9, 98, 23],
  ];

  const inputs = matrixContainer.querySelectorAll("input[data-row]");
  inputs.forEach((input) => {
    const i = parseInt(input.dataset.row);
    const j = parseInt(input.dataset.col);
    if (i < defaultMatrix.length && j < defaultMatrix[0].length) {
      input.value = defaultMatrix[i][j];
    }
  });
}

function clearInputs() {
  const inputs = matrixContainer.querySelectorAll("input[data-row]");
  inputs.forEach((input) => {
    input.value = 0;
    input.classList.remove("prohibited");
  });

  currentProblem.prohibitedCells.clear();

  // Hide visualization
  visualizationSection.classList.add("hidden");
}

function toggleFormat() {
  const newMode = toggleDisplayMode();

  if (newMode === "fraction") {
    toggleFormatBtn.textContent = "Show as Decimals";
  } else {
    toggleFormatBtn.textContent = "Show as Fractions";
  }

  // Re-render if we have a solution
  if (currentResult) {
    displayResults();
  }
}
