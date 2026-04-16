// ============================================
// UTILITY FUNCTIONS FOR ASSIGNMENT PROBLEM
// ============================================

const INFINITY_VALUE = 999999;
const INFINITY_DISPLAY = "∞";

/**
 * Deep copy a 2D array
 */
function deepCopy(matrix) {
  if (!Array.isArray(matrix)) return matrix;
  return matrix.map((row) =>
    Array.isArray(row) ? row.map((cell) => cell) : row
  );
}

/**
 * Create a matrix with given dimensions and default value
 */
function createMatrix(rows, cols, defaultValue = 0) {
  return Array(rows)
    .fill(null)
    .map(() => Array(cols).fill(defaultValue));
}

/**
 * Check if matrix is square
 */
function isSquare(matrix) {
  return matrix.length === matrix[0].length;
}

/**
 * Make matrix square by adding dummy rows or columns
 */
function makeSquare(matrix, isMaximization = false) {
  const rows = matrix.length;
  const cols = matrix[0].length;

  if (rows === cols) {
    return {
      matrix: deepCopy(matrix),
      dummyRows: [],
      dummyCols: [],
      wasModified: false,
    };
  }

  let newMatrix = deepCopy(matrix);
  const dummyRows = [];
  const dummyCols = [];

  if (rows < cols) {
    // Add dummy rows
    const diff = cols - rows;
    for (let i = 0; i < diff; i++) {
      newMatrix.push(Array(cols).fill(0));
      dummyRows.push(rows + i);
    }
  } else {
    // Add dummy columns
    const diff = rows - cols;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < diff; j++) {
        newMatrix[i].push(0);
      }
    }
    for (let j = 0; j < diff; j++) {
      dummyCols.push(cols + j);
    }
  }

  return {
    matrix: newMatrix,
    dummyRows,
    dummyCols,
    wasModified: true,
  };
}

/**
 * Convert maximization to minimization problem
 */
function convertToMinimization(matrix) {
  const maxVal = Math.max(...matrix.flat().filter((v) => v !== INFINITY_VALUE));
  return matrix.map((row) =>
    row.map((cell) =>
      cell === INFINITY_VALUE ? INFINITY_VALUE : maxVal - cell
    )
  );
}

/**
 * Get minimum value in an array, ignoring infinity
 */
function getMinIgnoreInfinity(arr) {
  const filtered = arr.filter((v) => v !== INFINITY_VALUE && v !== null);
  if (filtered.length === 0) return 0;
  return Math.min(...filtered);
}

/**
 * Get minimum value in a row
 */
function getRowMin(matrix, row) {
  return getMinIgnoreInfinity(matrix[row]);
}

/**
 * Get minimum value in a column
 */
function getColMin(matrix, col) {
  return getMinIgnoreInfinity(matrix.map((row) => row[col]));
}

/**
 * Count zeros in matrix (excluding infinity)
 */
function countZeros(matrix) {
  let count = 0;
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) {
      if (matrix[i][j] === 0) count++;
    }
  }
  return count;
}

/**
 * Find all zeros in matrix
 */
function findZeros(matrix) {
  const zeros = [];
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) {
      if (matrix[i][j] === 0) {
        zeros.push({ row: i, col: j });
      }
    }
  }
  return zeros;
}

/**
 * Check if a value is infinity
 */
function isInfinity(value) {
  return value === INFINITY_VALUE || value === Infinity;
}

/**
 * Format number for display
 */
function formatNumber(num, decimals = 2) {
  if (isInfinity(num)) return INFINITY_DISPLAY;
  if (num === 0) return "0";
  if (Number.isInteger(num)) return num.toString();
  return num.toFixed(decimals);
}

/**
 * Convert decimal to fraction (simple approximation)
 */
function toFraction(decimal) {
  if (isInfinity(decimal)) return INFINITY_DISPLAY;
  if (Number.isInteger(decimal)) return decimal.toString();

  const tolerance = 1.0e-6;
  let numerator = 1;
  let denominator = 1;

  let x = Math.abs(decimal);
  let a = Math.floor(x);
  let h1 = 1,
    h2 = 0,
    k1 = 0,
    k2 = 1;
  let b = x - a;

  while (
    Math.abs(x - numerator / denominator) > tolerance &&
    denominator < 10000
  ) {
    h1 = a * h2 + h1;
    k1 = a * k2 + k1;

    if (Math.abs(b) < tolerance) break;
    x = 1 / b;
    a = Math.floor(x);
    b = x - a;

    let temp = h1;
    h1 = h2;
    h2 = temp;
    temp = k1;
    k1 = k2;
    k2 = temp;

    numerator = h1;
    denominator = k1;
  }

  if (decimal < 0) numerator = -numerator;

  if (denominator === 1) return numerator.toString();
  return `${numerator}/${denominator}`;
}

/**
 * Format value based on current display mode
 */
function formatValue(value, asFraction = false) {
  if (value === 0) return "0";
  if (value === null || value === undefined) return "-";
  if (isInfinity(value)) return INFINITY_DISPLAY;

  if (asFraction) {
    return toFraction(value);
  } else {
    return formatNumber(value);
  }
}

/**
 * Validate input matrix
 */
function validateMatrix(matrix) {
  const errors = [];

  if (!matrix || matrix.length === 0) {
    errors.push("Matrix is empty");
    return errors;
  }

  const rows = matrix.length;
  const cols = matrix[0].length;

  for (let i = 0; i < rows; i++) {
    if (matrix[i].length !== cols) {
      errors.push(`Row ${i + 1} has inconsistent number of columns`);
    }

    for (let j = 0; j < matrix[i].length; j++) {
      const val = matrix[i][j];
      if (val < 0 && !isInfinity(val)) {
        errors.push(`Negative value at (${i + 1}, ${j + 1}): ${val}`);
      }
    }
  }

  // Check if any row or column is entirely prohibited
  for (let i = 0; i < rows; i++) {
    const allProhibited = matrix[i].every((v) => isInfinity(v));
    if (allProhibited) {
      errors.push(
        `Worker ${i + 1} cannot be assigned to any task (all prohibited)`
      );
    }
  }

  for (let j = 0; j < cols; j++) {
    let allProhibited = true;
    for (let i = 0; i < rows; i++) {
      if (!isInfinity(matrix[i][j])) {
        allProhibited = false;
        break;
      }
    }
    if (allProhibited) {
      errors.push(
        `Task ${j + 1} cannot be assigned to any worker (all prohibited)`
      );
    }
  }

  return errors;
}

/**
 * Generate a random problem
 */
function generateRandomProblem(size, isMaximization = false) {
  const matrix = [];
  const maxCost = isMaximization ? 100 : 50;

  for (let i = 0; i < size; i++) {
    const row = [];
    for (let j = 0; j < size; j++) {
      row.push(Math.floor(Math.random() * maxCost) + 1);
    }
    matrix.push(row);
  }

  return matrix;
}

/**
 * Calculate total cost for a given assignment
 */
function calculateTotalCost(originalMatrix, assignment) {
  let total = 0;
  for (const { row, col } of assignment) {
    if (!isInfinity(originalMatrix[row][col])) {
      total += originalMatrix[row][col];
    }
  }
  return total;
}

/**
 * Check if assignment is valid (no prohibited assignments)
 */
function isValidAssignment(originalMatrix, assignment) {
  for (const { row, col } of assignment) {
    if (isInfinity(originalMatrix[row][col])) {
      return false;
    }
  }
  return true;
}

// Display mode management
let currentDisplayMode = "decimal";

function getDisplayMode() {
  return currentDisplayMode;
}

function toggleDisplayMode() {
  currentDisplayMode =
    currentDisplayMode === "decimal" ? "fraction" : "decimal";
  return currentDisplayMode;
}

function setDisplayMode(mode) {
  currentDisplayMode = mode;
}
