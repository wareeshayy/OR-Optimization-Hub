// ============================================
// UTILITY FUNCTIONS FOR TRANSPORTATION PROBLEM
// ============================================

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
 * Check if problem is balanced (total supply = total demand)
 */
function isBalanced(supply, demand) {
  const totalSupply = supply.reduce((a, b) => a + b, 0);
  const totalDemand = demand.reduce((a, b) => a + b, 0);
  return Math.abs(totalSupply - totalDemand) < 0.0001;
}

/**
 * Balance problem by adding dummy row or column
 */
function balanceProblem(costs, supply, demand) {
  const totalSupply = supply.reduce((a, b) => a + b, 0);
  const totalDemand = demand.reduce((a, b) => a + b, 0);

  if (Math.abs(totalSupply - totalDemand) < 0.0001) {
    return {
      costs,
      supply,
      demand,
      balanced: true,
      wasBalanced: true,
      balanceInfo: {
        totalSupply,
        totalDemand,
        message: "Problem is already balanced (Supply = Demand)",
      },
    };
  }

  let newCosts = deepCopy(costs);
  let newSupply = [...supply];
  let newDemand = [...demand];
  let balanceInfo = {
    totalSupply,
    totalDemand,
    wasUnbalanced: true,
  };

  if (totalSupply > totalDemand) {
    // Add dummy destination (column)
    const shortage = totalSupply - totalDemand;
    newDemand.push(shortage);
    newCosts.forEach((row) => row.push(0)); // Zero cost for dummy
    balanceInfo.type = "dummy_destination";
    balanceInfo.dummyAmount = shortage;
    balanceInfo.message = `Supply (${totalSupply}) > Demand (${totalDemand}). Added Dummy Destination D${newDemand.length} with demand ${shortage} and zero costs.`;
  } else {
    // Add dummy source (row)
    const shortage = totalDemand - totalSupply;
    newSupply.push(shortage);
    newCosts.push(Array(demand.length).fill(0)); // Zero cost for dummy
    balanceInfo.type = "dummy_source";
    balanceInfo.dummyAmount = shortage;
    balanceInfo.message = `Demand (${totalDemand}) > Supply (${totalSupply}). Added Dummy Source S${newSupply.length} with supply ${shortage} and zero costs.`;
  }

  return {
    costs: newCosts,
    supply: newSupply,
    demand: newDemand,
    balanced: true,
    wasBalanced: false,
    balanceInfo,
  };
}

/**
 * Calculate total transportation cost
 */
function calculateTotalCost(allocation, costs) {
  let total = 0;
  for (let i = 0; i < allocation.length; i++) {
    for (let j = 0; j < allocation[i].length; j++) {
      if (allocation[i][j] > 0) {
        total += allocation[i][j] * costs[i][j];
      }
    }
  }
  return total;
}

/**
 * Count number of allocated cells (non-zero)
 */
function countAllocations(allocation) {
  let count = 0;
  for (let i = 0; i < allocation.length; i++) {
    for (let j = 0; j < allocation[i].length; j++) {
      if (allocation[i][j] > 0) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Check if allocation is degenerate
 */
function isDegenerate(allocation) {
  const m = allocation.length;
  const n = allocation[0].length;
  const allocatedCells = countAllocations(allocation);
  return allocatedCells < m + n - 1;
}

/**
 * Format number for display
 */
function formatNumber(num, decimals = 2) {
  if (num === 0) return "0";
  if (Number.isInteger(num)) return num.toString();
  return num.toFixed(decimals);
}

/**
 * Convert decimal to fraction (simple)
 */
function toFraction(decimal) {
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

  if (asFraction) {
    return toFraction(value);
  } else {
    return formatNumber(value);
  }
}

/**
 * Get all allocated cells positions
 */
function getAllocatedCells(allocation) {
  const cells = [];
  for (let i = 0; i < allocation.length; i++) {
    for (let j = 0; j < allocation[i].length; j++) {
      if (allocation[i][j] > 0) {
        cells.push({ row: i, col: j, value: allocation[i][j] });
      }
    }
  }
  return cells;
}

/**
 * Find minimum value in array
 */
function findMin(arr) {
  return Math.min(...arr.filter((x) => x !== null && x !== Infinity));
}

/**
 * Find maximum value in array
 */
function findMax(arr) {
  return Math.max(...arr.filter((x) => x !== null && x !== -Infinity));
}

/**
 * Get indices of minimum value in array
 */
function argMin(arr) {
  let minVal = Infinity;
  let minIdx = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] < minVal) {
      minVal = arr[i];
      minIdx = i;
    }
  }
  return minIdx;
}

/**
 * Get indices of maximum value in array
 */
function argMax(arr) {
  let maxVal = -Infinity;
  let maxIdx = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] > maxVal) {
      maxVal = arr[i];
      maxIdx = i;
    }
  }
  return maxIdx;
}

/**
 * Check if all elements in array are null/undefined
 */
function allNull(arr) {
  return arr.every((x) => x === null || x === undefined);
}

/**
 * Print matrix to console (for debugging)
 */
function printMatrix(matrix, label = "Matrix") {
  console.log(`\n${label}:`);
  console.table(matrix);
}

/**
 * Transpose a matrix
 */
function transpose(matrix) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const result = createMatrix(cols, rows);

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      result[j][i] = matrix[i][j];
    }
  }

  return result;
}

/**
 * Generate random integer between min and max (inclusive)
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generate random transportation problem
 */
function generateRandomProblem(sources = 3, destinations = 4) {
  // Generate random costs (avoid zeros for better problems)
  const costs = createMatrix(sources, destinations);
  for (let i = 0; i < sources; i++) {
    for (let j = 0; j < destinations; j++) {
      costs[i][j] = randomInt(1, 20);
    }
  }

  // Generate random supply
  const supply = Array(sources)
    .fill(0)
    .map(() => randomInt(10, 50));

  // Generate random demand that balances with supply
  const totalSupply = supply.reduce((a, b) => a + b, 0);
  const demand = Array(destinations).fill(0);

  let remainingDemand = totalSupply;
  for (let j = 0; j < destinations - 1; j++) {
    const maxDemand = Math.min(remainingDemand - (destinations - j - 1), 50);
    demand[j] = randomInt(10, maxDemand);
    remainingDemand -= demand[j];
  }
  demand[destinations - 1] = remainingDemand;

  return { costs, supply, demand };
}

/**
 * Validate input data
 */
function validateInputs(costs, supply, demand) {
  const errors = [];

  if (!costs || costs.length === 0) {
    errors.push("Cost matrix is empty");
    return errors;
  }

  const m = costs.length;
  const n = costs[0].length;

  if (supply.length !== m) {
    errors.push(
      `Supply array length (${supply.length}) doesn't match sources (${m})`
    );
  }

  if (demand.length !== n) {
    errors.push(
      `Demand array length (${demand.length}) doesn't match destinations (${n})`
    );
  }

  // Check for negative values
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (costs[i][j] < 0) {
        errors.push(`Negative cost at position (${i}, ${j})`);
      }
    }
  }

  for (let i = 0; i < supply.length; i++) {
    if (supply[i] < 0) {
      errors.push(`Negative supply at source ${i + 1}`);
    }
  }

  for (let j = 0; j < demand.length; j++) {
    if (demand[j] < 0) {
      errors.push(`Negative demand at destination ${j + 1}`);
    }
  }

  return errors;
}
