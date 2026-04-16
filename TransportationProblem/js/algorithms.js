// ============================================
// TRANSPORTATION PROBLEM ALGORITHMS
// ============================================

// ============================================
// NORTHWEST CORNER METHOD
// ============================================
function northwestCorner(costs, supply, demand) {
  const m = costs.length;
  const n = costs[0].length;
  const allocation = createMatrix(m, n, 0);
  const steps = [];

  // Create working copies
  let supplyCopy = [...supply];
  let demandCopy = [...demand];

  steps.push({
    description: `<strong>Northwest Corner Method</strong><br>Start from the top-left corner (Source 1, Destination 1) and allocate as much as possible.<br>Move right when a column's demand is satisfied, move down when a row's supply is exhausted.`,
    allocation: deepCopy(allocation),
    supply: [...supplyCopy],
    demand: [...demandCopy],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    stepType: "intro",
  });

  let i = 0,
    j = 0;
  let stepNumber = 1;

  while (i < m && j < n) {
    const availableSupply = supplyCopy[i];
    const availableDemand = demandCopy[j];
    const allocate = Math.min(availableSupply, availableDemand);
    allocation[i][j] = allocate;

    const beforeSupply = [...supplyCopy];
    const beforeDemand = [...demandCopy];

    supplyCopy[i] -= allocate;
    demandCopy[j] -= allocate;

    let moveDescription = "";
    if (supplyCopy[i] === 0 && demandCopy[j] === 0) {
      moveDescription =
        "Both supply and demand exhausted. Moving diagonally (prioritizing next row).";
    } else if (supplyCopy[i] === 0) {
      moveDescription = `Supply of Source ${i + 1
        } exhausted. Moving down to Source ${i + 2}.`;
    } else {
      moveDescription = `Demand of Destination ${j + 1
        } satisfied. Moving right to Destination ${j + 2}.`;
    }

    steps.push({
      description: `<strong>Step ${stepNumber}:</strong> Cell (S${i + 1}, D${j + 1
        })<br>
        Available Supply: ${formatNumber(
          availableSupply
        )} | Available Demand: ${formatNumber(availableDemand)}<br>
        <span class="highlight-allocation">Allocate: min(${formatNumber(
          availableSupply
        )}, ${formatNumber(availableDemand)}) = <strong>${formatNumber(
          allocate
        )}</strong> units</span><br>
        Cost per unit: ${costs[i][j]} | Cell cost: ${formatNumber(
          allocate
        )} × ${costs[i][j]} = ${formatNumber(allocate * costs[i][j])}<br>
        Remaining Supply: ${formatNumber(beforeSupply[i])} - ${formatNumber(
          allocate
        )} = ${formatNumber(supplyCopy[i])}<br>
        Remaining Demand: ${formatNumber(beforeDemand[j])} - ${formatNumber(
          allocate
        )} = ${formatNumber(demandCopy[j])}<br>
        <em>${moveDescription}</em>`,
      allocation: deepCopy(allocation),
      supply: [...supply],
      demand: [...demand],
      remainingSupply: [...supplyCopy],
      remainingDemand: [...demandCopy],
      selectedCell: { row: i, col: j },
      allocated: allocate,
      stepType: "allocation",
    });

    stepNumber++;

    // Move to next cell
    if (supplyCopy[i] === 0 && demandCopy[j] === 0) {
      if (i < m - 1) {
        i++;
      } else {
        j++;
      }
    } else if (supplyCopy[i] === 0) {
      i++;
    } else {
      j++;
    }
  }

  const totalCost = calculateTotalCost(allocation, costs);
  const allocatedCells = countAllocations(allocation);

  steps.push({
    description: `<strong>Northwest Corner Method Complete!</strong><br>
      Total allocations made: ${allocatedCells} (Required: ${m + n - 1})<br>
      ${allocatedCells < m + n - 1
        ? '<span style="color: var(--warning-color);">⚠ Solution is degenerate (will be resolved in MODI)</span>'
        : "✓ Non-degenerate solution"
      }<br>
      <span class="total-cost">Total Transportation Cost: ${formatNumber(
        totalCost
      )}</span>`,
    allocation: deepCopy(allocation),
    supply: [...supply],
    demand: [...demand],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    finalStep: true,
    stepType: "summary",
  });

  return {
    allocation,
    steps,
    totalCost,
    method: "Northwest Corner",
  };
}

// ============================================
// LEAST COST METHOD (LCM)
// ============================================
function leastCostMethod(costs, supply, demand) {
  const m = costs.length;
  const n = costs[0].length;
  const allocation = createMatrix(m, n, 0);
  const steps = [];

  let supplyCopy = [...supply];
  let demandCopy = [...demand];

  // Create list of all cells with their costs
  let cellCosts = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      cellCosts.push({ row: i, col: j, cost: costs[i][j] });
    }
  }
  cellCosts.sort((a, b) => a.cost - b.cost);

  steps.push({
    description: `<strong>Least Cost Method (LCM)</strong><br>
      Find the cell with minimum cost among all available cells and allocate maximum possible.<br>
      Repeat until all supply and demand are satisfied.<br>
      <em>This method often gives better initial solution than Northwest Corner.</em>`,
    allocation: deepCopy(allocation),
    supply: [...supplyCopy],
    demand: [...demandCopy],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    stepType: "intro",
  });

  let stepNumber = 1;
  let iteration = 0;

  while (iteration < m * n) {
    // Find minimum cost among available cells
    let minCost = Infinity;
    let minI = -1,
      minJ = -1;
    let availableCells = [];

    for (let i = 0; i < m; i++) {
      if (supplyCopy[i] > 0) {
        for (let j = 0; j < n; j++) {
          if (demandCopy[j] > 0) {
            availableCells.push({ row: i, col: j, cost: costs[i][j] });
            if (costs[i][j] < minCost) {
              minCost = costs[i][j];
              minI = i;
              minJ = j;
            }
          }
        }
      }
    }

    // If no valid cell found, we're done
    if (minI === -1) break;

    // Allocate to minimum cost cell
    const availableSupply = supplyCopy[minI];
    const availableDemand = demandCopy[minJ];
    const allocate = Math.min(availableSupply, availableDemand);
    allocation[minI][minJ] = allocate;

    const beforeSupply = [...supplyCopy];
    const beforeDemand = [...demandCopy];

    supplyCopy[minI] -= allocate;
    demandCopy[minJ] -= allocate;

    // Show available cells for this step
    let availableCellsStr = availableCells
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 5)
      .map((c) => `(S${c.row + 1},D${c.col + 1}):${c.cost}`)
      .join(", ");
    if (availableCells.length > 5) availableCellsStr += "...";

    steps.push({
      description: `<strong>Step ${stepNumber}:</strong> Select minimum cost cell<br>
        Available cells (sorted by cost): ${availableCellsStr}<br>
        <strong>Selected Cell:</strong> (S${minI + 1}, D${minJ + 1
        }) with cost = ${minCost} (minimum)<br>
        Available Supply: ${formatNumber(
          availableSupply
        )} | Available Demand: ${formatNumber(availableDemand)}<br>
        <span class="highlight-allocation">Allocate: min(${formatNumber(
          availableSupply
        )}, ${formatNumber(availableDemand)}) = <strong>${formatNumber(
          allocate
        )}</strong> units</span><br>
        Cell cost: ${formatNumber(allocate)} × ${minCost} = ${formatNumber(
          allocate * minCost
        )}`,
      allocation: deepCopy(allocation),
      supply: [...supply],
      demand: [...demand],
      remainingSupply: [...supplyCopy],
      remainingDemand: [...demandCopy],
      selectedCell: { row: minI, col: minJ },
      allocated: allocate,
      minCost: minCost,
      stepType: "allocation",
    });

    stepNumber++;
    iteration++;
  }

  const totalCost = calculateTotalCost(allocation, costs);
  const allocatedCells = countAllocations(allocation);

  steps.push({
    description: `<strong>Least Cost Method Complete!</strong><br>
      Total allocations made: ${allocatedCells} (Required: ${m + n - 1})<br>
      ${allocatedCells < m + n - 1
        ? '<span style="color: var(--warning-color);">⚠ Solution is degenerate (will be resolved in MODI)</span>'
        : "✓ Non-degenerate solution"
      }<br>
      <span class="total-cost">Total Transportation Cost: ${formatNumber(
        totalCost
      )}</span>`,
    allocation: deepCopy(allocation),
    supply: [...supply],
    demand: [...demand],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    finalStep: true,
    stepType: "summary",
  });

  return {
    allocation,
    steps,
    totalCost,
    method: "Least Cost Method",
  };
}

// ============================================
// VOGEL'S APPROXIMATION METHOD (VAM)
// ============================================
function vogelsMethod(costs, supply, demand) {
  const m = costs.length;
  const n = costs[0].length;
  const allocation = createMatrix(m, n, 0);
  const steps = [];

  let supplyCopy = [...supply];
  let demandCopy = [...demand];

  steps.push({
    description: `<strong>Vogel's Approximation Method (VAM)</strong><br>
      1. Calculate penalty for each row and column (difference between two smallest costs)<br>
      2. Select the row or column with maximum penalty<br>
      3. Allocate to the cell with minimum cost in that row/column<br>
      <em>VAM usually provides the best initial solution among basic methods.</em>`,
    allocation: deepCopy(allocation),
    supply: [...supply],
    demand: [...demand],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    stepType: "intro",
  });

  let stepNumber = 1;
  let iteration = 0;

  while (iteration < m * n) {
    // Calculate row penalties
    const rowPenalties = [];
    const rowPenaltyDetails = [];
    for (let i = 0; i < m; i++) {
      if (supplyCopy[i] > 0) {
        const availableCosts = [];
        for (let j = 0; j < n; j++) {
          if (demandCopy[j] > 0) {
            availableCosts.push({ cost: costs[i][j], col: j });
          }
        }
        if (availableCosts.length >= 2) {
          availableCosts.sort((a, b) => a.cost - b.cost);
          rowPenalties[i] = availableCosts[1].cost - availableCosts[0].cost;
          rowPenaltyDetails[
            i
          ] = `${availableCosts[1].cost} - ${availableCosts[0].cost} = ${rowPenalties[i]}`;
        } else if (availableCosts.length === 1) {
          rowPenalties[i] = availableCosts[0].cost;
          rowPenaltyDetails[i] = `Only one cell: ${availableCosts[0].cost}`;
        } else {
          rowPenalties[i] = null;
          rowPenaltyDetails[i] = null;
        }
      } else {
        rowPenalties[i] = null;
        rowPenaltyDetails[i] = null;
      }
    }

    // Calculate column penalties
    const colPenalties = [];
    const colPenaltyDetails = [];
    for (let j = 0; j < n; j++) {
      if (demandCopy[j] > 0) {
        const availableCosts = [];
        for (let i = 0; i < m; i++) {
          if (supplyCopy[i] > 0) {
            availableCosts.push({ cost: costs[i][j], row: i });
          }
        }
        if (availableCosts.length >= 2) {
          availableCosts.sort((a, b) => a.cost - b.cost);
          colPenalties[j] = availableCosts[1].cost - availableCosts[0].cost;
          colPenaltyDetails[
            j
          ] = `${availableCosts[1].cost} - ${availableCosts[0].cost} = ${colPenalties[j]}`;
        } else if (availableCosts.length === 1) {
          colPenalties[j] = availableCosts[0].cost;
          colPenaltyDetails[j] = `Only one cell: ${availableCosts[0].cost}`;
        } else {
          colPenalties[j] = null;
          colPenaltyDetails[j] = null;
        }
      } else {
        colPenalties[j] = null;
        colPenaltyDetails[j] = null;
      }
    }

    // Check if all penalties are null (done)
    if (allNull(rowPenalties) && allNull(colPenalties)) break;

    // Find maximum penalty
    const validRowPenalties = rowPenalties.filter((p) => p !== null);
    const validColPenalties = colPenalties.filter((p) => p !== null);
    const maxRowPenalty =
      validRowPenalties.length > 0 ? Math.max(...validRowPenalties) : -Infinity;
    const maxColPenalty =
      validColPenalties.length > 0 ? Math.max(...validColPenalties) : -Infinity;

    let selectedRow = -1,
      selectedCol = -1;
    let selectionReason = "";

    if (maxRowPenalty >= maxColPenalty && maxRowPenalty !== -Infinity) {
      // Select row with max penalty
      selectedRow = argMax(rowPenalties);
      selectionReason = `Row S${selectedRow + 1
        } has maximum penalty = ${maxRowPenalty}`;

      // Find minimum cost in this row
      let minCost = Infinity;
      for (let j = 0; j < n; j++) {
        if (demandCopy[j] > 0 && costs[selectedRow][j] < minCost) {
          minCost = costs[selectedRow][j];
          selectedCol = j;
        }
      }
    } else if (maxColPenalty !== -Infinity) {
      // Select column with max penalty
      selectedCol = argMax(colPenalties);
      selectionReason = `Column D${selectedCol + 1
        } has maximum penalty = ${maxColPenalty}`;

      // Find minimum cost in this column
      let minCost = Infinity;
      for (let i = 0; i < m; i++) {
        if (supplyCopy[i] > 0 && costs[i][selectedCol] < minCost) {
          minCost = costs[i][selectedCol];
          selectedRow = i;
        }
      }
    }

    if (selectedRow === -1 || selectedCol === -1) break;

    // Allocate
    const availableSupply = supplyCopy[selectedRow];
    const availableDemand = demandCopy[selectedCol];
    const allocate = Math.min(availableSupply, availableDemand);
    allocation[selectedRow][selectedCol] = allocate;

    supplyCopy[selectedRow] -= allocate;
    demandCopy[selectedCol] -= allocate;

    // Build penalty display string
    let penaltyStr = "<strong>Row Penalties:</strong> ";
    for (let i = 0; i < m; i++) {
      if (rowPenalties[i] !== null) {
        const isMax = rowPenalties[i] === maxRowPenalty;
        penaltyStr += `S${i + 1}: <span class="penalty-value${isMax ? " max-penalty" : ""
          }">${rowPenalties[i]}</span> `;
      }
    }
    penaltyStr += "<br><strong>Column Penalties:</strong> ";
    for (let j = 0; j < n; j++) {
      if (colPenalties[j] !== null) {
        const isMax = colPenalties[j] === maxColPenalty;
        penaltyStr += `D${j + 1}: <span class="penalty-value${isMax ? " max-penalty" : ""
          }">${colPenalties[j]}</span> `;
      }
    }

    steps.push({
      description: `<strong>Step ${stepNumber}:</strong> Calculate penalties and allocate<br>
        ${penaltyStr}<br>
        <strong>Selection:</strong> ${selectionReason}<br>
        Select cell (S${selectedRow + 1}, D${selectedCol + 1
        }) with minimum cost = ${costs[selectedRow][selectedCol]}<br>
        <span class="highlight-allocation">Allocate: min(${formatNumber(
          availableSupply
        )}, ${formatNumber(availableDemand)}) = <strong>${formatNumber(
          allocate
        )}</strong> units</span><br>
        Cell cost: ${formatNumber(allocate)} × ${costs[selectedRow][selectedCol]
        } = ${formatNumber(allocate * costs[selectedRow][selectedCol])}`,
      allocation: deepCopy(allocation),
      supply: [...supply],
      demand: [...demand],
      remainingSupply: [...supplyCopy],
      remainingDemand: [...demandCopy],
      selectedCell: { row: selectedRow, col: selectedCol },
      allocated: allocate,
      rowPenalties: [...rowPenalties],
      colPenalties: [...colPenalties],
      maxRowPenalty,
      maxColPenalty,
      stepType: "allocation",
    });

    stepNumber++;
    iteration++;
  }

  const totalCost = calculateTotalCost(allocation, costs);
  const allocatedCells = countAllocations(allocation);

  steps.push({
    description: `<strong>Vogel's Approximation Method Complete!</strong><br>
      Total allocations made: ${allocatedCells} (Required: ${m + n - 1})<br>
      ${allocatedCells < m + n - 1
        ? '<span style="color: var(--warning-color);">⚠ Solution is degenerate (will be resolved in MODI)</span>'
        : "✓ Non-degenerate solution"
      }<br>
      <span class="total-cost">Total Transportation Cost: ${formatNumber(
        totalCost
      )}</span>`,
    allocation: deepCopy(allocation),
    supply: [...supply],
    demand: [...demand],
    remainingSupply: [...supplyCopy],
    remainingDemand: [...demandCopy],
    selectedCell: null,
    finalStep: true,
    stepType: "summary",
  });

  return {
    allocation,
    steps,
    totalCost,
    method: "Vogel's Approximation Method",
  };
}

// ============================================
// MODI METHOD (Modified Distribution)
// ============================================

/**
 * Resolve degeneracy by adding epsilon allocation
 * Ensures we have m + n - 1 basic variables
 */
function resolveDegeneracy(allocation, costs) {
  const m = allocation.length;
  const n = allocation[0].length;
  const required = m + n - 1;
  let current = countAllocations(allocation);

  const EPSILON = 0.0001;
  const newAllocation = deepCopy(allocation);
  const epsilonCells = [];

  // Add epsilon to independent cells until we have enough
  while (current < required) {
    let bestI = -1,
      bestJ = -1;
    let minCost = Infinity;

    // Find unallocated cell that won't create dependency
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (newAllocation[i][j] === 0 && costs[i][j] < minCost) {
          // Check if adding epsilon here maintains independence
          newAllocation[i][j] = EPSILON;
          if (!willCreateCycle(newAllocation, i, j)) {
            minCost = costs[i][j];
            bestI = i;
            bestJ = j;
          }
          newAllocation[i][j] = 0;
        }
      }
    }

    if (bestI !== -1) {
      newAllocation[bestI][bestJ] = EPSILON;
      epsilonCells.push({ row: bestI, col: bestJ });
      current++;
    } else {
      break;
    }
  }

  return {
    allocation: newAllocation,
    degeneracyResolved: epsilonCells.length > 0,
    epsilonCells,
  };
}

/**
 * Check if adding a cell would create a cycle in the allocation
 * Uses proper graph cycle detection via DFS
 */
function willCreateCycle(allocation, checkRow, checkCol) {
  const m = allocation.length;
  const n = allocation[0].length;

  // Get all allocated cells (including the one we're checking)
  const allocatedCells = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (allocation[i][j] > 0) {
        allocatedCells.push({ row: i, col: j });
      }
    }
  }

  // Build bipartite graph: rows on one side, columns on the other
  // Edge exists if there's an allocation at (row, col)
  const rowEdges = Array(m).fill(null).map(() => []);
  const colEdges = Array(n).fill(null).map(() => []);

  for (const cell of allocatedCells) {
    rowEdges[cell.row].push(cell.col);
    colEdges[cell.col].push(cell.row);
  }

  // Include the cell we're checking
  rowEdges[checkRow].push(checkCol);
  colEdges[checkCol].push(checkRow);

  // DFS to detect cycle starting from checkRow
  // Check if we can reach back to checkRow going through checkCol
  const visitedRows = new Set();
  const visitedCols = new Set();

  function canReachStart(currentCol, targetRow, fromRow) {
    if (visitedCols.has(currentCol)) return false;
    visitedCols.add(currentCol);

    for (const nextRow of colEdges[currentCol]) {
      if (nextRow === fromRow) continue; // Don't go back immediately

      if (nextRow === targetRow && visitedRows.size > 0) {
        return true; // Found cycle back to start
      }

      if (visitedRows.has(nextRow)) continue;
      visitedRows.add(nextRow);

      for (const nextCol of rowEdges[nextRow]) {
        if (nextCol === currentCol) continue;
        if (canReachStart(nextCol, targetRow, nextRow)) {
          return true;
        }
      }
    }
    return false;
  }

  // Check if adding this cell creates a path from checkRow back to itself
  visitedRows.add(checkRow);
  return canReachStart(checkCol, checkRow, checkRow);
}

/**
 * Calculate u and v values using MODI method
 */
function calculateUV(allocation, costs) {
  const m = allocation.length;
  const n = allocation[0].length;

  const u = Array(m).fill(null);
  const v = Array(n).fill(null);

  // Set u[0] = 0
  u[0] = 0;

  // Get allocated cells
  const allocatedCells = getAllocatedCells(allocation);

  const calculationSteps = [];
  calculationSteps.push(`Set u₁ = 0 (starting value)`);

  let iterations = 0;
  const maxIterations = (m + n) * 2;

  while (iterations < maxIterations) {
    let updated = false;

    for (const cell of allocatedCells) {
      const i = cell.row;
      const j = cell.col;

      // c[i][j] = u[i] + v[j]
      if (u[i] !== null && v[j] === null) {
        v[j] = costs[i][j] - u[i];
        calculationSteps.push(
          `From c[${i + 1}][${j + 1}] = ${costs[i][j]}: v${j + 1} = c${i + 1}${j + 1
          } - u${i + 1} = ${costs[i][j]} - ${u[i]} = ${v[j]}`
        );
        updated = true;
      } else if (u[i] === null && v[j] !== null) {
        u[i] = costs[i][j] - v[j];
        calculationSteps.push(
          `From c[${i + 1}][${j + 1}] = ${costs[i][j]}: u${i + 1} = c${i + 1}${j + 1
          } - v${j + 1} = ${costs[i][j]} - ${v[j]} = ${u[i]}`
        );
        updated = true;
      }
    }

    // Check if all u and v are calculated
    if (u.every((val) => val !== null) && v.every((val) => val !== null)) {
      break;
    }

    if (!updated) {
      // Fill remaining with 0
      for (let i = 0; i < m; i++) {
        if (u[i] === null) u[i] = 0;
      }
      for (let j = 0; j < n; j++) {
        if (v[j] === null) v[j] = 0;
      }
      break;
    }

    iterations++;
  }

  return { u, v, calculationSteps };
}

/**
 * Find the cell with most negative opportunity cost (for entering)
 */
function findImprovingCell(allocation, costs, u, v) {
  const m = allocation.length;
  const n = allocation[0].length;

  let minOpportunityCost = -0.0001; // Small tolerance
  let enterRow = -1,
    enterCol = -1;

  const opportunityCosts = createMatrix(m, n, null);

  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (allocation[i][j] === 0 || allocation[i][j] < 0.001) {
        // Non-allocated or epsilon cell
        const oppCost = costs[i][j] - u[i] - v[j];
        opportunityCosts[i][j] = oppCost;

        if (oppCost < minOpportunityCost) {
          minOpportunityCost = oppCost;
          enterRow = i;
          enterCol = j;
        }
      }
    }
  }

  return {
    enterRow,
    enterCol,
    minOpportunityCost,
    opportunityCosts,
    isOptimal: enterRow === -1, // No negative opportunity cost found
  };
}

/**
 * Find a closed loop starting from the entering cell
 * Uses stepping stone method - alternating horizontal and vertical moves
 * Can find loops of any even length (4, 6, 8, etc.)
 */
function findClosedLoop(allocation, enterRow, enterCol) {
  const m = allocation.length;
  const n = allocation[0].length;

  // Build list of all basic (allocated) cells, plus the entering cell
  const basicCells = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (allocation[i][j] > 0) {
        basicCells.push({ row: i, col: j });
      }
    }
  }

  // Add entering cell to the set for loop finding
  basicCells.push({ row: enterRow, col: enterCol });

  // Build row and column maps for quick lookup
  const cellsByRow = {};
  const cellsByCol = {};
  for (const cell of basicCells) {
    if (!cellsByRow[cell.row]) cellsByRow[cell.row] = [];
    if (!cellsByCol[cell.col]) cellsByCol[cell.col] = [];
    cellsByRow[cell.row].push(cell.col);
    cellsByCol[cell.col].push(cell.row);
  }

  // DFS to find loop - must alternate horizontal/vertical moves
  // isHorizontal: true = next move should be along the row (change column)
  //               false = next move should be along the column (change row)
  function findPath(currentRow, currentCol, path, isHorizontal, usedCells) {
    // Check if we've completed a loop back to start
    if (path.length >= 4 && currentRow === enterRow && currentCol === enterCol) {
      return [...path]; // Found a valid loop!
    }

    // Limit path length to prevent infinite loops in degenerate cases
    if (path.length > m + n + 2) {
      return null;
    }

    const cellKey = `${currentRow},${currentCol}`;

    if (isHorizontal) {
      // Move horizontally: stay in same row, change column
      const colsInRow = cellsByRow[currentRow] || [];
      for (const nextCol of colsInRow) {
        if (nextCol === currentCol) continue; // Can't stay in same cell

        // Check if this is the entering cell (can only use at start and end)
        const isEnteringCell = (currentRow === enterRow && nextCol === enterCol);

        // If returning to entering cell, must have path length >= 3 (to make loop of 4)
        if (isEnteringCell && path.length < 3) continue;

        // For other cells, check if already used in path
        const nextKey = `${currentRow},${nextCol}`;
        if (!isEnteringCell && usedCells.has(nextKey)) continue;

        // Add to path and recurse
        const newUsed = new Set(usedCells);
        newUsed.add(nextKey);

        const result = findPath(
          currentRow,
          nextCol,
          [...path, [currentRow, nextCol]],
          false, // Next move must be vertical
          newUsed
        );
        if (result) return result;
      }
    } else {
      // Move vertically: stay in same column, change row
      const rowsInCol = cellsByCol[currentCol] || [];
      for (const nextRow of rowsInCol) {
        if (nextRow === currentRow) continue; // Can't stay in same cell

        // Check if this is the entering cell
        const isEnteringCell = (nextRow === enterRow && currentCol === enterCol);

        // If returning to entering cell, must have path length >= 3
        if (isEnteringCell && path.length < 3) continue;

        // For other cells, check if already used
        const nextKey = `${nextRow},${currentCol}`;
        if (!isEnteringCell && usedCells.has(nextKey)) continue;

        // Add to path and recurse
        const newUsed = new Set(usedCells);
        newUsed.add(nextKey);

        const result = findPath(
          nextRow,
          currentCol,
          [...path, [nextRow, currentCol]],
          true, // Next move must be horizontal
          newUsed
        );
        if (result) return result;
      }
    }

    return null; // No valid path found from this state
  }

  // Start with entering cell, try horizontal first
  const startUsed = new Set([`${enterRow},${enterCol}`]);
  let loop = findPath(enterRow, enterCol, [[enterRow, enterCol]], true, startUsed);

  if (loop && loop.length >= 4) {
    // Remove the duplicate ending cell (we want the loop to not include start twice)
    if (loop[loop.length - 1][0] === enterRow && loop[loop.length - 1][1] === enterCol) {
      loop = loop.slice(0, -1);
    }
    return loop;
  }

  // Try starting with vertical move
  const startUsed2 = new Set([`${enterRow},${enterCol}`]);
  loop = findPath(enterRow, enterCol, [[enterRow, enterCol]], false, startUsed2);

  if (loop && loop.length >= 4) {
    if (loop[loop.length - 1][0] === enterRow && loop[loop.length - 1][1] === enterCol) {
      loop = loop.slice(0, -1);
    }
    return loop;
  }

  // No loop found
  console.warn('Could not find closed loop for entering cell:', enterRow, enterCol);
  console.log('Basic cells:', basicCells);
  return [[enterRow, enterCol]]; // Return just entering cell as fallback
}

/**
 * Improve allocation using the loop
 */
function improveAllocation(allocation, loop) {
  if (loop.length < 4) return { allocation, theta: 0, successful: false };

  const newAllocation = deepCopy(allocation);

  // Find minimum value at minus positions (odd indices)
  let theta = Infinity;
  let leavingCell = null;

  for (let i = 1; i < loop.length; i += 2) {
    const [r, c] = loop[i];
    if (newAllocation[r][c] < theta) {
      theta = newAllocation[r][c];
      leavingCell = { row: r, col: c };
    }
  }

  if (theta === Infinity || theta === 0) {
    return { allocation: newAllocation, theta: 0, successful: false };
  }

  // Add/subtract along loop
  for (let i = 0; i < loop.length; i++) {
    const [r, c] = loop[i];
    if (i % 2 === 0) {
      newAllocation[r][c] += theta; // Add (plus positions)
    } else {
      newAllocation[r][c] -= theta; // Subtract (minus positions)
    }
  }

  // Clean up very small values (floating point errors)
  for (let i = 0; i < newAllocation.length; i++) {
    for (let j = 0; j < newAllocation[0].length; j++) {
      if (Math.abs(newAllocation[i][j]) < 0.0001) {
        newAllocation[i][j] = 0;
      }
    }
  }

  return { allocation: newAllocation, theta, leavingCell, successful: true };
}

/**
 * Complete MODI optimization process with detailed steps
 */
function modiMethod(initialAllocation, costs) {
  const m = costs.length;
  const n = costs[0].length;
  const steps = [];
  let allocation = deepCopy(initialAllocation);
  const supply = Array(m).fill(0);
  const demand = Array(n).fill(0);

  // Calculate supply and demand from initial allocation
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      supply[i] += initialAllocation[i][j];
      demand[j] += initialAllocation[i][j];
    }
  }

  steps.push({
    type: "intro",
    description: `<strong>MODI Method (Modified Distribution)</strong><br>
      1. Calculate dual variables u and v using allocated cells: cᵢⱼ = uᵢ + vⱼ<br>
      2. Calculate opportunity costs for empty cells: Δᵢⱼ = cᵢⱼ - uᵢ - vⱼ<br>
      3. If all Δᵢⱼ ≥ 0, solution is optimal<br>
      4. Otherwise, find entering cell (most negative Δ), form loop, and improve<br>
      <em>Required allocations: m + n - 1 = ${m} + ${n} - 1 = ${m + n - 1
      }</em>`,
    allocation: deepCopy(allocation),
  });

  // Check and resolve degeneracy
  const allocCount = countAllocations(allocation);
  if (allocCount < m + n - 1) {
    const result = resolveDegeneracy(allocation, costs);
    allocation = result.allocation;

    if (result.degeneracyResolved) {
      const epsilonDesc = result.epsilonCells
        .map((c) => `(S${c.row + 1}, D${c.col + 1})`)
        .join(", ");
      steps.push({
        type: "degeneracy",
        description: `<strong>⚠️ Degeneracy Detected</strong><br>
          Current allocations: ${allocCount} | Required: ${m + n - 1}<br>
          Adding ε (epsilon) at: ${epsilonDesc}<br>
          <em>Epsilon is a very small positive value used to maintain the required number of basic variables.</em>`,
        allocation: deepCopy(allocation),
      });
    }
  }

  let iteration = 0;
  const maxIterations = 50;

  while (iteration < maxIterations) {
    iteration++;

    // Calculate u and v values
    const { u, v, calculationSteps } = calculateUV(allocation, costs);

    // Build u,v calculation display
    let uvDisplay = "<strong>Dual Variables Calculation:</strong><br>";
    uvDisplay += `u values: [${u
      .map((val, i) => `u${i + 1}=${formatNumber(val)}`)
      .join(", ")}]<br>`;
    uvDisplay += `v values: [${v
      .map((val, j) => `v${j + 1}=${formatNumber(val)}`)
      .join(", ")}]`;

    steps.push({
      type: "modi_uv",
      description: `<strong>MODI Iteration ${iteration}: Calculate u and v values</strong><br>
        Using formula: cᵢⱼ = uᵢ + vⱼ for all allocated cells<br>
        ${uvDisplay}`,
      allocation: deepCopy(allocation),
      u: [...u],
      v: [...v],
      calculationSteps: calculationSteps,
    });

    // Find improving cell
    const {
      enterRow,
      enterCol,
      minOpportunityCost,
      opportunityCosts,
      isOptimal,
    } = findImprovingCell(allocation, costs, u, v);

    // Build opportunity costs display
    let oppCostDisplay =
      "<strong>Opportunity Costs (Δᵢⱼ = cᵢⱼ - uᵢ - vⱼ):</strong><br>";
    let negativeFound = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (opportunityCosts[i][j] !== null) {
          const oppCost = opportunityCosts[i][j];
          if (oppCost < -0.001) {
            negativeFound.push(
              `(S${i + 1},D${j + 1}): ${formatNumber(oppCost)}`
            );
          }
        }
      }
    }

    if (isOptimal) {
      steps.push({
        type: "optimal",
        description: `<strong>✓ OPTIMAL SOLUTION FOUND!</strong><br>
          All opportunity costs are non-negative (Δᵢⱼ ≥ 0).<br>
          The current solution cannot be improved further.<br>
          <span class="total-cost">Final Total Cost: ${formatNumber(
          calculateTotalCost(allocation, costs)
        )}</span>`,
        allocation: deepCopy(allocation),
        u: [...u],
        v: [...v],
        opportunityCosts,
      });
      break;
    }

    steps.push({
      type: "improving_cell",
      description: `<strong>Check Optimality: Negative Opportunity Costs Found</strong><br>
        Negative Δ values: ${negativeFound.join(", ")}<br>
        <strong>Entering Cell:</strong> (S${enterRow + 1}, D${enterCol + 1
        }) with Δ = ${formatNumber(minOpportunityCost)} (most negative)`,
      allocation: deepCopy(allocation),
      enterRow,
      enterCol,
      opportunityCosts,
      u: [...u],
      v: [...v],
    });

    // Find closed loop
    const loop = findClosedLoop(allocation, enterRow, enterCol);

    if (loop.length < 4) {
      steps.push({
        type: "error",
        description: `<strong>⚠️ Could not find valid closed loop</strong><br>
          This may indicate an issue with the solution structure.<br>
          Stopping optimization.`,
        allocation: deepCopy(allocation),
      });
      break;
    }

    // Build loop display
    let loopDisplay = loop
      .map((cell, idx) => {
        const sign = idx % 2 === 0 ? "+" : "-";
        const [r, c] = cell;
        return `<span class="loop-${sign === "+" ? "plus" : "minus"}">(S${r + 1
          },D${c + 1}) ${sign}</span>`;
      })
      .join(" → ");

    // Find theta (minimum at minus positions)
    let theta = Infinity;
    for (let i = 1; i < loop.length; i += 2) {
      const [r, c] = loop[i];
      if (allocation[r][c] < theta) {
        theta = allocation[r][c];
      }
    }

    steps.push({
      type: "closed_loop",
      description: `<strong>Closed Loop Found</strong><br>
        Path: ${loopDisplay}<br>
        <strong>θ (transfer amount):</strong> minimum at (-) positions = ${formatNumber(
        theta
      )}`,
      allocation: deepCopy(allocation),
      loop,
    });

    // Improve allocation
    const improvement = improveAllocation(allocation, loop);

    if (!improvement.successful) {
      steps.push({
        type: "error",
        description: `<strong>⚠️ Could not improve allocation</strong><br>
          Loop improvement failed. Stopping optimization.`,
        allocation: deepCopy(allocation),
      });
      break;
    }

    allocation = improvement.allocation;

    const newCost = calculateTotalCost(allocation, costs);
    const costReduction = improvement.theta * Math.abs(minOpportunityCost);

    steps.push({
      type: "improved",
      description: `<strong>Allocation Improved!</strong><br>
        Transferred θ = ${formatNumber(
        improvement.theta
      )} units along the loop<br>
        Cost reduction: θ × |Δ| = ${formatNumber(
        improvement.theta
      )} × ${formatNumber(Math.abs(minOpportunityCost))} = ${formatNumber(
        costReduction
      )}<br>
        <span class="total-cost">New Total Cost: ${formatNumber(
        newCost
      )}</span>`,
      allocation: deepCopy(allocation),
    });
  }

  if (iteration >= maxIterations) {
    steps.push({
      type: "warning",
      description: `<strong>⚠️ Maximum iterations reached</strong><br>
        Optimization stopped after ${maxIterations} iterations.<br>
        Current solution may not be optimal.`,
      allocation: deepCopy(allocation),
    });
  }

  const totalCost = calculateTotalCost(allocation, costs);

  return {
    allocation,
    steps,
    totalCost,
    method: "MODI",
  };
}
